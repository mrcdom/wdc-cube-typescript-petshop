/*
 * The actions of the converted subjects (session, units) end to end: the actions client (`petshop-shared-api`, with
 * the default transport over `fetch`) against the run's server (SQL on PGlite or PostgreSQL, Nest). Checks the Outcome, the
 * structured errors (`error.is(...)`) and the messages in the session's language; and, on the server side, the
 * conversion of `RestBinary` into a response.
 */
import {
  AvatarImageGet,
  BannerImageGet,
  CustomerImageGet,
  DemoConfigGet,
  DemoConfigUpdate,
  DemoRestore,
  DemoStateGet,
  PetImageGet,
  ProductImageGet,
  TaskGet,
  UnitLogoGet,
  DEMO_PASSWORD,
  FileCreate,
  FileGet,
  RestError,
  RestErrors,
  SessionCreate,
  SessionDelete,
  SessionGet,
  SessionRecover,
  UnitGet,
  UnitQuery,
  UnitUpdate,
  UserCreate,
  UserDelete,
  UserGet,
  UserQuery,
  UserUpdate,
  type Session,
} from 'petshop-shared-api';
import { responseOf } from 'petshop-backend-business';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Own base: only the actions' requests go to the in-process API (Nest under test uses the real `fetch`). */
const BASE = 'http://actions.test/api';

beforeEach(() => {
  // created on the first request: tests that do not call the API do not start a server
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  // the actions' default transport `fetch` goes straight to the in-process API; the rest goes to the network
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://actions.test', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate({ fields: { login, password: DEMO_PASSWORD } }).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

/** The failure of a run (or a test error, if it did not fail). */
async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`expected RestError, got ${String(caught)}`);
  return caught;
}

describe('session via actions', () => {
  it('sign in, reread the token session, sign out', async () => {
    const created = await new SessionCreate({ fields: { login: ' Ana ', password: DEMO_PASSWORD } }).run({ baseUrl: BASE });
    expect(created.status).toBe(200);
    expect(created.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(created.session.user.login).toBe('ana');
    const session = { token: created.session.token, baseUrl: BASE };
    const { session: again } = await new SessionGet().run(session);
    expect(again.units.map((u) => u.id)).toEqual(created.session.user.unitIds);
    expect((await new SessionDelete().run(session)).status).toBe(204);
  });

  it('structured errors, with the message in the session language', async () => {
    const wrong = await failureOf(new SessionCreate({ fields: { login: 'ana', password: 'x' } }).run({ baseUrl: BASE, locale: 'pt-BR' }));
    expect(wrong.is(SessionCreate.Errors.CredentialsInvalid)).toBe(true);
    const english = await failureOf(new SessionCreate({ fields: { login: 'ana', password: 'x' } }).run({ baseUrl: BASE, locale: 'en-US' }));
    expect(english.is(SessionCreate.Errors.CredentialsInvalid)).toBe(true);
    expect(english.message).not.toBe(wrong.message);
    const missing = await failureOf(new SessionCreate({ fields: { login: 'ana' } as SessionCreate.Fields }).run({ baseUrl: BASE }));
    expect(missing.is(SessionCreate.Errors.CredentialsRequired)).toBe(true);
    const expired = await failureOf(new SessionGet().run({ baseUrl: BASE, token: 'demo.1.x-y' }));
    expect(expired.is(RestErrors.Session)).toBe(true);
    expect((await new SessionRecover({ fields: { login: 'nobody' } }).run({ baseUrl: BASE })).status).toBe(204);
    expect((await failureOf(new SessionRecover().run({ baseUrl: BASE }))).is(SessionRecover.Errors.LoginRequired)).toBe(true);
  });
});

describe('units via actions', () => {
  it('units: list, read, update; profile and unit checked', async () => {
    const ana = await signIn('ana');
    const { units } = await new UnitQuery().run(ana);
    expect(units.length).toBeGreaterThan(1);
    const { unit } = await new UnitGet({ id: 1 }).run(ana);
    const { unit: saved } = await new UnitUpdate({ id: 1, fields: { name: 'Centro', monthlyGoal: 123 } }).run(ana);
    expect(saved).toMatchObject({ id: 1, name: 'Centro', monthlyGoal: 123, hours: unit.hours });
    expect((await failureOf(new UnitGet({ id: 999 }).run(ana))).is(RestErrors.NotFound)).toBe(true);
    expect((await failureOf(new UnitUpdate({ id: 1, fields: { hours: [] } }).run(ana))).is(UnitUpdate.Errors.Invalid)).toBe(true);
    const bruno = await signIn('bruno');
    expect((await failureOf(new UnitUpdate({ id: 1, fields: { name: 'X' } }).run(bruno))).is(RestErrors.Forbidden)).toBe(true);
  });

  it('users: create (201), duplicate login, update, delete (204), not oneself', async () => {
    const ana = await signIn('ana');
    const fields = { name: 'Zeca Tatu', login: 'zz.test', profile: 'receptionist', unitIds: [1] } as const;
    const created = await new UserCreate({ fields: { ...fields, unitIds: [...fields.unitIds] } }).run(ana);
    expect(created.status).toBe(201);
    expect(created.user).toMatchObject({ login: 'zz.test', initials: 'ZT' });
    const taken = await failureOf(new UserCreate({ fields: { ...fields, unitIds: [1] } }).run(ana));
    expect(taken.is(UserCreate.Errors.LoginTaken)).toBe(true);
    const { user } = await new UserUpdate({ id: created.user.id, fields: { name: 'Zeca Tatu Filho' } }).run(ana);
    expect(user.name).toBe('Zeca Tatu Filho');
    expect((await new UserGet({ id: user.id }).run(ana)).user.name).toBe('Zeca Tatu Filho');
    expect((await new UserDelete({ id: user.id }).run(ana)).status).toBe(204);
    expect((await new UserQuery().run(ana)).users.some((u) => u.id === user.id)).toBe(false);
    const self = await failureOf(new UserDelete({ id: 1 }).run(ana));
    expect(self.is(UserDelete.Errors.DeleteSelf)).toBe(true);
    expect(self.is(UserDelete.Errors.HasVisits)).toBe(false);
    expect(taken.reason).toBe('users.login_taken');
    expect(self.reason).toBe('users.delete_self');
  });
});

describe('files via actions (multipart and url)', () => {
  it('uploads via multipart, reads by url; errors with reason', async () => {
    const ana = await signIn('ana');
    const { status, files } = await new FileCreate({ files: [{ content: new Blob(['exam'], { type: 'text/plain' }), name: 'exam.txt' }] }).run(ana);
    expect(status).toBe(201);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({ name: 'exam.txt', type: 'text/plain', size: 4 });
    // the browser would fetch the signed url on its own, without a token
    const response = await fetch(`${BASE}/${files[0]!.url}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toBe("attachment; filename*=UTF-8''exam.txt");
    expect(response.headers.get('Content-Security-Policy')).toContain('sandbox');
    expect(await response.text()).toBe('exam');
    // the action builds the same address from the signed fields (exp, sig as query fields)
    const signed = new URL(files[0]!.url, 'http://x/');
    const { exp, sig } = { exp: Number(signed.searchParams.get('exp')), sig: signed.searchParams.get('sig')! };
    expect((await fetch(new FileGet({ id: files[0]!.id, exp, sig }).url({ baseUrl: BASE }))).status).toBe(200);
    // unsigned: refused before the file is even looked up
    const unsigned = await fetch(new FileGet({ id: 999999 }).url({ baseUrl: BASE }));
    expect(unsigned.status).toBe(403);
    expect(await unsigned.json()).toMatchObject({ code: 'forbidden', reason: 'files.forbidden' });
    const badType = await failureOf(new FileCreate({ files: [{ content: new Blob(['x'], { type: 'application/x-msdownload' }), name: 'a.exe' }] }).run(ana));
    expect(badType.is(FileCreate.Errors.BadType)).toBe(true);
    // a form without files (the action sends a form only when given a file): the request by hand
    const noFile = await fetch(`${BASE}/files`, { method: 'POST', headers: { Authorization: `Bearer ${ana.token}` }, body: new FormData() });
    expect(noFile.status).toBe(FileCreate.Errors.NoFile.status);
    expect(((await noFile.json()) as { reason?: string }).reason).toBe(FileCreate.Errors.NoFile.reason);
  });

  it('body that is not multipart: 400 with reason files.not_multipart', async () => {
    const ana = await signIn('ana');
    const response = await fetch(`${BASE}/files`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ana.token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'bad_request', reason: 'files.not_multipart' });
  });
});

describe('RestBinary on the server', () => {
  it('becomes a response with type, file name and cache', async () => {
    const response = responseOf({ status: 200, body: { bytes: 'a;b\n', contentType: 'text/csv', fileName: 'x.csv', cache: true } });
    expect(response.headers.get('Content-Type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('Content-Disposition')).toBe('attachment; filename="x.csv"');
    expect(response.headers.get('Cache-Control')).toContain('max-age');
    expect(await response.text()).toBe('a;b\n');
    const png = responseOf({ status: 200, body: { bytes: new Uint8Array([137, 80]), contentType: 'image/png' } });
    expect(png.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await png.arrayBuffer())).toEqual(new Uint8Array([137, 80]));
  });

  it('JSON with extra headers; no body', async () => {
    const response = responseOf({ status: 200, headers: { 'X-Total-Count': '3' }, body: [1] });
    expect(response.headers.get('X-Total-Count')).toBe('3');
    expect(await response.json()).toEqual([1]);
    expect(responseOf({ status: 204 }).status).toBe(204);
  });
});

describe('demo via actions (images by url, tasks and controls)', () => {
  it('images: url built by the action, cached SVG; 404 with reason', async () => {
    const urls = [
      new PetImageGet({ id: 1 }).url({ baseUrl: BASE }),
      new PetImageGet({ id: 3600, variant: 2 }).url({ baseUrl: BASE }),
      new ProductImageGet({ id: 42 }).url({ baseUrl: BASE }),
      new AvatarImageGet({ id: 1 }).url({ baseUrl: BASE }),
      new CustomerImageGet({ id: 7 }).url({ baseUrl: BASE }),
      new BannerImageGet({ id: 1, width: 320 }).url({ baseUrl: BASE }),
      new UnitLogoGet({ id: 2 }).url({ baseUrl: BASE }),
    ];
    expect(urls[1]).toBe(`${BASE}/img/pet/3600.svg?v=2`);
    for (const url of urls) {
      const response = await fetch(url);
      expect(response.status, url).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('image/svg+xml; charset=utf-8');
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400');
    }
    expect(await (await fetch(urls[5]!)).text()).toContain('width="320" height="96"');
    const missing = await fetch(new PetImageGet({ id: 99999 }).url({ baseUrl: BASE }));
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: 'not_found', reason: 'demo.pet_not_found' });
    // a name that is not `<id>.svg` (the action only builds ids): the address by hand
    const badName = await fetch(`${BASE}/img/pet/abc.svg`);
    expect(badName.status).toBe(404);
    expect(await badName.json()).toMatchObject({ code: 'not_found', reason: 'demo.bad_image_name' });
  });

  it('missing task: 404 with reason; requires a session', async () => {
    const ana = await signIn('ana', 'en-US');
    const missing = await failureOf(new TaskGet({ id: 999999 }).run(ana));
    expect(missing.is(TaskGet.Errors.NotFound)).toBe(true);
    expect(missing.status).toBe(404);
    expect((await failureOf(new TaskGet({ id: 1 }).run({ baseUrl: BASE }))).is(RestErrors.Session)).toBe(true);
  });

  it('configuration, state and restore; range errors with reason', async () => {
    const session = { baseUrl: BASE };
    const { config } = await new DemoConfigGet().run(session);
    expect(config).toMatchObject({ seedVersion: expect.any(Number), anchor: expect.any(String) });
    const { config: saved } = await new DemoConfigUpdate({ fields: { latencyMin: 0, latencyMax: 0, failRate: 0 } }).run(session);
    expect(saved).toMatchObject({ latencyMin: 0, latencyMax: 0, failRate: 0, anchor: config.anchor });
    const range = await failureOf(new DemoConfigUpdate({ fields: { failRate: 2 } }).run({ baseUrl: BASE, locale: 'pt-BR' }));
    expect(range.is(DemoConfigUpdate.Errors.OutOfRange)).toBe(true);
    expect(range.message).toBe('"failRate" deve estar entre 0 e 1.');
    const inverted = await failureOf(new DemoConfigUpdate({ fields: { latencyMin: 300, latencyMax: 100 } }).run(session));
    expect(inverted.is(DemoConfigUpdate.Errors.LatencyInverted)).toBe(true);
    const { state } = await new DemoStateGet().run(session);
    expect(state.config).toEqual({ latencyMin: 0, latencyMax: 0, failRate: 0 });
    expect(state.counts['customers']).toBeGreaterThan(0);
    const { restored } = await new DemoRestore().run(session);
    expect(restored.anchor).toBe(config.anchor);
    expect(restored.counts['customers']).toBe(state.counts['customers']);
  });
});
