/*
 * As ações dos assuntos convertidos (session, units) de ponta a ponta: o cliente das ações (`petshop-shared-api`, com o
 * transporte padrão sobre `fetch`) contra o servidor da rodada (worker em memória, SQL, Nest). Confere o Outcome, os
 * erros estruturados (`error.is(...)`) e as mensagens no idioma da sessão; e, do lado do servidor, a conversão de
 * `RestBinary` em resposta.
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
import { responseOf } from 'petshop-backend-resources';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Base própria: só os pedidos das ações vão à API em processo (o Nest em teste usa o `fetch` de verdade). */
const BASE = 'http://acoes.teste/api';

beforeEach(() => {
  // criada no primeiro pedido: os testes que não chamam a API não sobem servidor
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  // o `fetch` do transporte padrão das ações vai direto à API em processo; o resto segue para a rede
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://acoes.teste', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate().login(login).password(DEMO_PASSWORD).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

/** A falha de uma execução (ou erro do teste, se não falhou). */
async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`esperava RestError, veio ${String(caught)}`);
  return caught;
}

describe('session por ações', () => {
  it('entrar, reler a sessão do token, sair', async () => {
    const created = await new SessionCreate().login(' Ana ').password(DEMO_PASSWORD).run({ baseUrl: BASE });
    expect(created.status).toBe(200);
    expect(created.elapsedMs).toBeGreaterThanOrEqual(0);
    expect(created.session.user.login).toBe('ana');
    const session = { token: created.session.token, baseUrl: BASE };
    const { session: again } = await new SessionGet().run(session);
    expect(again.units.map((u) => u.id)).toEqual(created.session.user.unitIds);
    expect((await new SessionDelete().run(session)).status).toBe(204);
  });

  it('erros estruturados, com a mensagem no idioma da sessão', async () => {
    const wrong = await failureOf(new SessionCreate().login('ana').password('x').run({ baseUrl: BASE, locale: 'pt-BR' }));
    expect(wrong.is(SessionCreate.Errors.CredentialsInvalid)).toBe(true);
    const english = await failureOf(new SessionCreate().login('ana').password('x').run({ baseUrl: BASE, locale: 'en-US' }));
    expect(english.is(SessionCreate.Errors.CredentialsInvalid)).toBe(true);
    expect(english.message).not.toBe(wrong.message);
    const missing = await failureOf(new SessionCreate().login('ana').run({ baseUrl: BASE }));
    expect(missing.is(SessionCreate.Errors.CredentialsRequired)).toBe(true);
    const expired = await failureOf(new SessionGet().run({ baseUrl: BASE, token: 'demo.1.x-y' }));
    expect(expired.is(RestErrors.Session)).toBe(true);
    expect((await new SessionRecover().login('quem').run({ baseUrl: BASE })).status).toBe(204);
    expect((await failureOf(new SessionRecover().run({ baseUrl: BASE }))).is(SessionRecover.Errors.LoginRequired)).toBe(true);
  });
});

describe('units por ações', () => {
  it('unidades: listar, ler, alterar; perfil e unidade conferidos', async () => {
    const ana = await signIn('ana');
    const { units } = await new UnitQuery().run(ana);
    expect(units.length).toBeGreaterThan(1);
    const { unit } = await new UnitGet().id(1).run(ana);
    const { unit: saved } = await new UnitUpdate().id(1).name('Centro').monthlyGoal(123).run(ana);
    expect(saved).toMatchObject({ id: 1, name: 'Centro', monthlyGoal: 123, hours: unit.hours });
    expect((await failureOf(new UnitGet().id(999).run(ana))).is(RestErrors.NotFound)).toBe(true);
    expect((await failureOf(new UnitUpdate().id(1).hours([]).run(ana))).is(UnitUpdate.Errors.Invalid)).toBe(true);
    const bruno = await signIn('bruno');
    expect((await failureOf(new UnitUpdate().id(1).name('X').run(bruno))).is(RestErrors.Forbidden)).toBe(true);
  });

  it('usuários: incluir (201), login repetido, alterar, excluir (204), não a si mesmo', async () => {
    const ana = await signIn('ana');
    const fields = { name: 'Zeca Tatu', login: 'zz.teste', profile: 'receptionist', unitIds: [1] } as const;
    const created = await new UserCreate().fields({ ...fields, unitIds: [...fields.unitIds] }).run(ana);
    expect(created.status).toBe(201);
    expect(created.user).toMatchObject({ login: 'zz.teste', initials: 'ZT' });
    const taken = await failureOf(new UserCreate().fields({ ...fields, unitIds: [1] }).run(ana));
    expect(taken.is(UserCreate.Errors.LoginTaken)).toBe(true);
    const { user } = await new UserUpdate().id(created.user.id).fields({ name: 'Zeca Tatu Filho' }).run(ana);
    expect(user.name).toBe('Zeca Tatu Filho');
    expect((await new UserGet().id(user.id).run(ana)).user.name).toBe('Zeca Tatu Filho');
    expect((await new UserDelete().id(user.id).run(ana)).status).toBe(204);
    expect((await new UserQuery().run(ana)).users.some((u) => u.id === user.id)).toBe(false);
    const self = await failureOf(new UserDelete().id(1).run(ana));
    expect(self.is(UserDelete.Errors.DeleteSelf)).toBe(true);
    expect(self.is(UserDelete.Errors.HasVisits)).toBe(false);
    expect(taken.reason).toBe('users.login_taken');
    expect(self.reason).toBe('users.delete_self');
  });
});

describe('files por ações (multipart e url)', () => {
  it('envia por multipart, lê pelo endereço; erros com reason', async () => {
    const ana = await signIn('ana');
    const { status, files } = await new FileCreate().file(new Blob(['exame'], { type: 'text/plain' }), 'exame.txt').run(ana);
    expect(status).toBe(201);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({ name: 'exame.txt', type: 'text/plain', size: 5 });
    // o navegador buscaria o endereço sozinho, sem token
    const response = await fetch(new FileGet().id(files[0]!.id).url({ baseUrl: BASE }));
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Disposition')).toBe("attachment; filename*=UTF-8''exame.txt");
    expect(response.headers.get('Content-Security-Policy')).toContain('sandbox');
    expect(await response.text()).toBe('exame');
    const missing = await fetch(new FileGet().id(999999).url({ baseUrl: BASE }));
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: 'nao_encontrado', reason: 'files.not_found' });
    const badType = await failureOf(new FileCreate().file(new Blob(['x'], { type: 'application/x-msdownload' }), 'a.exe').run(ana));
    expect(badType.is(FileCreate.Errors.BadType)).toBe(true);
    const noFile = await failureOf(new FileCreate().form(new FormData()).run(ana));
    expect(noFile.is(FileCreate.Errors.NoFile)).toBe(true);
  });

  it('corpo que não é multipart: 400 com reason files.not_multipart', async () => {
    const ana = await signIn('ana');
    const response = await fetch(`${BASE}/arquivos`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ana.token}`, 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: 'pedido', reason: 'files.not_multipart' });
  });
});

describe('RestBinary no servidor', () => {
  it('vira resposta com tipo, nome de arquivo e cache', async () => {
    const response = responseOf({ status: 200, body: { bytes: 'a;b\n', contentType: 'text/csv', fileName: 'x.csv', cache: true } });
    expect(response.headers.get('Content-Type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('Content-Disposition')).toBe('attachment; filename="x.csv"');
    expect(response.headers.get('Cache-Control')).toContain('max-age');
    expect(await response.text()).toBe('a;b\n');
    const png = responseOf({ status: 200, body: { bytes: new Uint8Array([137, 80]), contentType: 'image/png' } });
    expect(png.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await png.arrayBuffer())).toEqual(new Uint8Array([137, 80]));
  });

  it('JSON com cabeçalhos extras; sem corpo', async () => {
    const response = responseOf({ status: 200, headers: { 'X-Total-Count': '3' }, body: [1] });
    expect(response.headers.get('X-Total-Count')).toBe('3');
    expect(await response.json()).toEqual([1]);
    expect(responseOf({ status: 204 }).status).toBe(204);
  });
});

describe('demo por ações (imagens por url, tarefas e controles)', () => {
  it('imagens: endereço montado pela ação, SVG em cache; 404 com reason', async () => {
    const urls = [
      new PetImageGet().id(1).url({ baseUrl: BASE }),
      new PetImageGet().id(3600).variant(2).url({ baseUrl: BASE }),
      new ProductImageGet().id(42).url({ baseUrl: BASE }),
      new AvatarImageGet().id(1).url({ baseUrl: BASE }),
      new CustomerImageGet().id(7).url({ baseUrl: BASE }),
      new BannerImageGet().id(1).width(320).url({ baseUrl: BASE }),
      new UnitLogoGet().id(2).url({ baseUrl: BASE }),
    ];
    expect(urls[1]).toBe(`${BASE}/img/pet/3600.svg?v=2`);
    for (const url of urls) {
      const response = await fetch(url);
      expect(response.status, url).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('image/svg+xml; charset=utf-8');
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400');
    }
    expect(await (await fetch(urls[5]!)).text()).toContain('width="320" height="96"');
    const missing = await fetch(new PetImageGet().id(99999).url({ baseUrl: BASE }));
    expect(missing.status).toBe(404);
    expect(await missing.json()).toMatchObject({ code: 'nao_encontrado', reason: 'demo.pet_not_found' });
    const badName = await fetch(new PetImageGet().file('abc.svg').url({ baseUrl: BASE }));
    expect(badName.status).toBe(404);
    expect(await badName.json()).toMatchObject({ code: 'nao_encontrado', reason: 'demo.bad_image_name' });
  });

  it('tarefa inexistente: 404 com reason; pede sessão', async () => {
    const ana = await signIn('ana', 'en-US');
    const missing = await failureOf(new TaskGet().id(999999).run(ana));
    expect(missing.is(TaskGet.Errors.NotFound)).toBe(true);
    expect(missing.status).toBe(404);
    expect((await failureOf(new TaskGet().id(1).run({ baseUrl: BASE }))).is(RestErrors.Session)).toBe(true);
  });

  it('configuração, estado e restauração; erros de faixa com reason', async () => {
    const session = { baseUrl: BASE };
    const { config } = await new DemoConfigGet().run(session);
    expect(config).toMatchObject({ seedVersion: expect.any(Number), anchor: expect.any(String) });
    const { config: saved } = await new DemoConfigUpdate().latency(0, 0).failRate(0).run(session);
    expect(saved).toMatchObject({ latencyMin: 0, latencyMax: 0, failRate: 0, anchor: config.anchor });
    const range = await failureOf(new DemoConfigUpdate().failRate(2).run({ baseUrl: BASE, locale: 'pt-BR' }));
    expect(range.is(DemoConfigUpdate.Errors.OutOfRange)).toBe(true);
    expect(range.message).toBe('"failRate" deve estar entre 0 e 1.');
    const inverted = await failureOf(new DemoConfigUpdate().latency(300, 100).run(session));
    expect(inverted.is(DemoConfigUpdate.Errors.LatencyInverted)).toBe(true);
    const { state } = await new DemoStateGet().run(session);
    expect(state.config).toEqual({ latencyMin: 0, latencyMax: 0, failRate: 0 });
    expect(state.counts['tutores']).toBeGreaterThan(0);
    const { restored } = await new DemoRestore().run(session);
    expect(restored.anchor).toBe(config.anchor);
    expect(restored.counts['tutores']).toBe(state.counts['tutores']);
  });
});
