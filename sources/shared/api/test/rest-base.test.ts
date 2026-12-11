/*
 * The base of the action API, without a server: building the request from the fluent parameters, the Outcome (status,
 * time and fields coming from headers), the structured RestError, the file (`RestFile`) and the replaceable `HttpClient`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HttpClient,
  isRestBinary,
  RestAction,
  RestError,
  RestErrors,
  restError,
  FileCreate,
  FileGet,
  RestUrlAction,
  SessionCreate,
  UnitErrors,
  UnitUpdate,
  UserGet,
  type RestFile,
  type RestOutcome,
  type RestReply,
  type RestResponse,
  type RestRoute,
} from '../lib/index.js';

/** A sample action with a query, a field coming from a header and its own error. */
class ThingQuery extends RestAction<ThingQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/things/:kind' };

  kind(kind: string): this {
    this.pathParams['kind'] = kind;
    return this;
  }

  search(text: string | undefined): this {
    this.queryParams['q'] = text;
    return this;
  }

  tags(...tags: string[]): this {
    this.queryParams['tag'] = tags;
    return this;
  }

  protected override decode(reply: RestReply): ThingQuery.Outcome {
    return this.decoded(reply, { items: reply.body as string[], total: Number(reply.headers['x-total-count'] ?? 0) });
  }

  override encode(outcome: ThingQuery.Outcome): RestResponse {
    return { status: outcome.status, headers: { 'X-Total-Count': String(outcome.total) }, body: outcome.items };
  }
}

namespace ThingQuery {
  export interface Outcome extends RestOutcome {
    items: string[];
    /** Comes in the `X-Total-Count` header. */
    total: number;
  }
  export const Errors = { Gone: restError(410, 'gone') } as const;
}

/** An action that downloads a file. */
class ThingDownload extends RestAction<ThingDownload.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/things.csv' };
  static override readonly accept = 'binary' as const;

  protected override decode(reply: RestReply): ThingDownload.Outcome {
    return this.decoded(reply, { file: reply.body as RestFile });
  }

  override encode(outcome: ThingDownload.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.file };
  }
}

namespace ThingDownload {
  export interface Outcome extends RestOutcome {
    file: RestFile;
  }
}

const original = HttpClient.INSTANCE;
afterEach(() => {
  HttpClient.INSTANCE = original;
  vi.unstubAllGlobals();
});

/** Fake `fetch`: keeps what it received and returns the given response. */
function stubFetch(response: () => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return response();
  });
  return calls;
}

describe('building the request', () => {
  it('path filled and encoded, query without the absent ones, lists repeated', () => {
    const request = new ThingQuery().kind('a b').search(undefined).tags('x', 'y').request();
    expect(request).toEqual({ method: 'GET', path: '/things/a%20b?tag=x&tag=y', accept: 'json' });
  });

  it('body built field by field by the fluent methods', () => {
    const request = new UnitUpdate({ id: 3, fields: { name: 'Centro', monthlyGoal: 100 } }).request();
    expect(request).toEqual({ method: 'PUT', path: '/units/3', body: { name: 'Centro', monthlyGoal: 100 }, accept: 'json' });
  });

  it('route and profiles are statics of the action', () => {
    expect(UnitUpdate.route).toEqual({ method: 'PUT', path: '/units/:id' });
    expect(UnitUpdate.profiles).toEqual(['manager']);
    expect(SessionCreate.profiles).toBe('public');
    expect(UserGet.profiles).toBeUndefined();
    expect(new UserGet().definition).toBe(UserGet);
  });

  it('a missing path parameter is a programming error', () => {
    expect(() => new UserGet().request()).toThrow(/UserGet.*"id"/);
  });
});

describe('sending and Outcome', () => {
  it('the session becomes headers; the Outcome brings status, time and the field that came in a header', async () => {
    const calls = stubFetch(() => new Response(JSON.stringify(['a', 'b']), { status: 200, headers: { 'X-Total-Count': '42' } }));
    const outcome = await new ThingQuery().kind('k').search('ana').run({ token: 'tok', locale: 'it-IT', baseUrl: 'http://x/api' });
    expect(calls[0]!.url).toBe('http://x/api/things/k?q=ana');
    expect(calls[0]!.init.headers).toMatchObject({ Authorization: 'Bearer tok', 'Accept-Language': 'it-IT', Accept: 'application/json' });
    expect(outcome.items).toEqual(['a', 'b']);
    expect(outcome.total).toBe(42);
    expect(outcome.status).toBe(200);
    expect(outcome.elapsedMs).toBeGreaterThanOrEqual(0);
  });

  it('JSON body with Content-Type; no session, no Authorization; default HttpClient base', async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ token: 't', user: {}, units: [] })));
    const { session } = await new SessionCreate({ fields: { login: 'ana', password: 'petshop' } }).run({});
    expect(session.token).toBe('t');
    expect(calls[0]!.url).toBe('/api/session');
    expect(calls[0]!.init.body).toBe('{"login":"ana","password":"petshop"}');
    expect(calls[0]!.init.headers).toEqual({ Accept: 'application/json', 'Content-Type': 'application/json' });
  });

  it('file: content, type and name from Content-Disposition', async () => {
    stubFetch(() => new Response('a;b\n', { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="things.csv"' } }));
    const { file } = await new ThingDownload().run({});
    expect(file.contentType).toBe('text/csv');
    expect(file.fileName).toBe('things.csv');
    expect(await file.content.text()).toBe('a;b\n');
  });

  it('the HttpClient is replaceable (another transport)', async () => {
    HttpClient.INSTANCE = new HttpClient(async (request) => ({ status: 200, headers: { 'x-total-count': '1' }, body: [request.path] }));
    const outcome = await new ThingQuery().kind('z').run({});
    expect(outcome.items).toEqual(['/things/z']);
    expect(outcome.total).toBe(1);
  });
});

describe('RestError', () => {
  it('an error response becomes a RestError with code, status, message and is() by definition', async () => {
    stubFetch(
      () =>
        new Response(JSON.stringify({ code: 'credentials', message: 'Usuário ou senha inválidos.', reason: 'session.credentials_invalid' }), { status: 401 }),
    );
    const failure = await new SessionCreate({ fields: { login: 'ana', password: 'x' } }).run({}).catch((caught: unknown) => caught);
    expect(failure).toBeInstanceOf(RestError);
    const error = failure as RestError;
    expect(error.status).toBe(401);
    expect(error.code).toBe('credentials');
    expect(error.message).toBe('Usuário ou senha inválidos.');
    expect(error.is(SessionCreate.Errors.CredentialsInvalid)).toBe(true);
    expect(SessionCreate.Errors.CredentialsInvalid.is(error)).toBe(true);
    expect(error.is(RestErrors.Session)).toBe(false);
    expect(error.toBody()).toEqual({ code: 'credentials', message: 'Usuário ou senha inválidos.', reason: 'session.credentials_invalid' });
  });

  it('error body out of format: http code and message in the session language', async () => {
    stubFetch(() => new Response('<html>', { status: 502 }));
    const error = (await new ThingQuery()
      .kind('k')
      .run({ locale: 'en-US' })
      .catch((caught: unknown) => caught)) as RestError;
    expect(error.status).toBe(502);
    expect(error.code).toBe('http');
    expect(error.message).toBe('Failure 502.');
  });

  it('no response: status 0, RestErrors.Network', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('failed to fetch');
    });
    const error = (await new ThingQuery()
      .kind('k')
      .run({ locale: 'pt-BR' })
      .catch((caught: unknown) => caught)) as RestError;
    expect(error.is(RestErrors.Network)).toBe(true);
    expect(error.message).toContain('Sem resposta do servidor');
  });

  it('the HttpClient reports failures (this is how the presentation handles the expired session)', async () => {
    stubFetch(() => new Response(JSON.stringify({ code: 'session', message: 'Sessão encerrada.' }), { status: 401 }));
    const seen: [number, string | undefined][] = [];
    HttpClient.INSTANCE.onFailure = (error, session) => seen.push([error.status, session.token]);
    try {
      await expect(new UserGet({ id: 1 }).run({ token: 'old' })).rejects.toBeInstanceOf(RestError);
    } finally {
      HttpClient.INSTANCE.onFailure = undefined;
    }
    expect(seen).toEqual([[401, 'old']]);
  });

  it('a structured definition creates the error with it', () => {
    const error = ThingQuery.Errors.Gone.error('Gone.');
    expect(error).toBeInstanceOf(RestError);
    expect(error.definition).toBe(ThingQuery.Errors.Gone);
    expect(error.is(ThingQuery.Errors.Gone)).toBe(true);
  });
});

describe('RestBinary', () => {
  it('is recognized by its shape (bytes + contentType)', () => {
    expect(isRestBinary({ bytes: new Uint8Array([1]), contentType: 'image/png' })).toBe(true);
    expect(isRestBinary({ bytes: '<svg/>', contentType: 'image/svg+xml', cache: true })).toBe(true);
    expect(isRestBinary({ items: [] })).toBe(false);
    expect(isRestBinary(null)).toBe(false);
  });
});

describe('address action (RestUrlAction)', () => {
  it('url() builds the address with the session or HttpClient base, without token; run does not exist on the client', async () => {
    expect(new FileGet({ id: 9 }).url({ baseUrl: 'https://x/api', token: 'secret' })).toBe('https://x/api/files/9');
    expect(new FileGet({ id: 9 }).url({})).toBe('/api/files/9');
    expect(FileGet.prototype).toBeInstanceOf(RestUrlAction);
    expect(FileGet.profiles).toBe('public');
    expect(FileGet.simulated).toBe(false);
    await expect(new FileGet({ id: 9 }).run({})).rejects.toThrow(/url\(session\)/);
  });
});

describe('multipart', () => {
  it('file() builds FormData and fetch receives it without a hand-set Content-Type', async () => {
    const calls = stubFetch(() => new Response(JSON.stringify([{ id: 1, name: 'a.txt', type: 'text/plain', size: 2 }]), { status: 201 }));
    const { files, status } = await new FileCreate({ files: [{ content: new Blob(['hi'], { type: 'text/plain' }), name: 'a.txt' }] }).run({ token: 't' });
    expect(status).toBe(201);
    expect(files[0]!.id).toBe(1);
    const body = calls[0]!.init.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect((body.get('file') as File).name).toBe('a.txt');
    expect(calls[0]!.init.headers).not.toHaveProperty('Content-Type');
  });
});

describe('reason', () => {
  it('is() compares by reason when the definition has one; the generic ones, by status and code', () => {
    const taken = new RestError(409, { code: 'conflict', message: 'x', reason: 'users.login_taken' });
    expect(taken.is(UnitErrors.LoginTaken)).toBe(true);
    expect(taken.is(UnitErrors.DeleteSelf)).toBe(false);
    expect(taken.is(RestErrors.Conflict)).toBe(true);
    const old = new RestError(409, { code: 'conflict', message: 'x' });
    expect(old.is(UnitErrors.LoginTaken)).toBe(false);
    expect(old.is(RestErrors.Conflict)).toBe(true);
    expect(taken.toBody()).toEqual({ code: 'conflict', message: 'x', reason: 'users.login_taken' });
    expect(UnitErrors.LoginTaken.error('y').reason).toBe('users.login_taken');
  });
});
