/*
 * A base da API por ações, sem servidor: a montagem do pedido a partir dos parâmetros fluentes, o Outcome (estado,
 * tempo e campos vindos de cabeçalho), o RestError estruturado, o arquivo (`RestFile`) e o `HttpClient` substituível.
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
} from '../src/index';

/** Uma ação de exemplo com consulta, campo vindo de cabeçalho e erro próprio. */
class ThingQuery extends RestAction<ThingQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/coisas/:kind' };

  kind(kind: string): this {
    this.pathParams['kind'] = kind;
    return this;
  }

  search(text: string | undefined): this {
    this.queryParams['busca'] = text;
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
    /** Vem no cabeçalho `X-Total-Count`. */
    total: number;
  }
  export const Errors = { Gone: restError(410, 'sumiu') } as const;
}

/** Uma ação que baixa um arquivo. */
class ThingDownload extends RestAction<ThingDownload.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/coisas.csv' };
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

/** `fetch` falso: guarda o que recebeu e devolve a resposta dada. */
function stubFetch(response: () => Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return response();
  });
  return calls;
}

describe('montagem do pedido', () => {
  it('caminho preenchido e codificado, consulta sem os ausentes, listas repetidas', () => {
    const request = new ThingQuery().kind('a b').search(undefined).tags('x', 'y').request();
    expect(request).toEqual({ method: 'GET', path: '/coisas/a%20b?tag=x&tag=y', accept: 'json' });
  });

  it('corpo montado campo a campo pelos métodos fluentes', () => {
    const request = new UnitUpdate().id(3).name('Centro').monthlyGoal(100).request();
    expect(request).toEqual({ method: 'PUT', path: '/unidades/3', body: { name: 'Centro', monthlyGoal: 100 }, accept: 'json' });
  });

  it('rota e perfis são estáticos da ação', () => {
    expect(UnitUpdate.route).toEqual({ method: 'PUT', path: '/unidades/:id' });
    expect(UnitUpdate.profiles).toEqual(['gerente']);
    expect(SessionCreate.profiles).toBe('public');
    expect(UserGet.profiles).toBeUndefined();
    expect(new UserGet().definition).toBe(UserGet);
  });

  it('falta de parâmetro de caminho é erro de programação', () => {
    expect(() => new UserGet().request()).toThrow(/UserGet.*"id"/);
  });
});

describe('envio e Outcome', () => {
  it('a sessão vira cabeçalhos; o Outcome traz estado, tempo e o campo que veio em cabeçalho', async () => {
    const calls = stubFetch(() => new Response(JSON.stringify(['a', 'b']), { status: 200, headers: { 'X-Total-Count': '42' } }));
    const outcome = await new ThingQuery().kind('k').search('ana').run({ token: 'tok', locale: 'it-IT', baseUrl: 'http://x/api' });
    expect(calls[0]!.url).toBe('http://x/api/coisas/k?busca=ana');
    expect(calls[0]!.init.headers).toMatchObject({ Authorization: 'Bearer tok', 'Accept-Language': 'it-IT', Accept: 'application/json' });
    expect(outcome.items).toEqual(['a', 'b']);
    expect(outcome.total).toBe(42);
    expect(outcome.status).toBe(200);
    expect(outcome.elapsedMs).toBeGreaterThanOrEqual(0);
  });

  it('corpo JSON com Content-Type; sem sessão, sem Authorization; base padrão do HttpClient', async () => {
    const calls = stubFetch(() => new Response(JSON.stringify({ token: 't', user: {}, units: [] })));
    const { session } = await new SessionCreate().login('ana').password('petshop').run({});
    expect(session.token).toBe('t');
    expect(calls[0]!.url).toBe('/api/sessao');
    expect(calls[0]!.init.body).toBe('{"login":"ana","password":"petshop"}');
    expect(calls[0]!.init.headers).toEqual({ Accept: 'application/json', 'Content-Type': 'application/json' });
  });

  it('arquivo: conteúdo, tipo e nome do Content-Disposition', async () => {
    stubFetch(() => new Response('a;b\n', { headers: { 'Content-Type': 'text/csv', 'Content-Disposition': 'attachment; filename="coisas.csv"' } }));
    const { file } = await new ThingDownload().run({});
    expect(file.contentType).toBe('text/csv');
    expect(file.fileName).toBe('coisas.csv');
    expect(await file.content.text()).toBe('a;b\n');
  });

  it('o HttpClient é substituível (outro transporte)', async () => {
    HttpClient.INSTANCE = new HttpClient(async (request) => ({ status: 200, headers: { 'x-total-count': '1' }, body: [request.path] }));
    const outcome = await new ThingQuery().kind('z').run({});
    expect(outcome.items).toEqual(['/coisas/z']);
    expect(outcome.total).toBe(1);
  });
});

describe('RestError', () => {
  it('resposta de erro vira RestError com código, estado, mensagem e is() pela definição', async () => {
    stubFetch(
      () =>
        new Response(JSON.stringify({ code: 'credenciais', message: 'Usuário ou senha inválidos.', reason: 'session.credentials_invalid' }), { status: 401 }),
    );
    const failure = await new SessionCreate()
      .login('ana')
      .password('x')
      .run({})
      .catch((caught: unknown) => caught);
    expect(failure).toBeInstanceOf(RestError);
    const error = failure as RestError;
    expect(error.status).toBe(401);
    expect(error.code).toBe('credenciais');
    expect(error.message).toBe('Usuário ou senha inválidos.');
    expect(error.is(SessionCreate.Errors.CredentialsInvalid)).toBe(true);
    expect(SessionCreate.Errors.CredentialsInvalid.is(error)).toBe(true);
    expect(error.is(RestErrors.Session)).toBe(false);
    expect(error.toBody()).toEqual({ code: 'credenciais', message: 'Usuário ou senha inválidos.', reason: 'session.credentials_invalid' });
  });

  it('corpo de erro fora do formato: código http e mensagem no idioma da sessão', async () => {
    stubFetch(() => new Response('<html>', { status: 502 }));
    const error = (await new ThingQuery()
      .kind('k')
      .run({ locale: 'en-US' })
      .catch((caught: unknown) => caught)) as RestError;
    expect(error.status).toBe(502);
    expect(error.code).toBe('http');
    expect(error.message).toBe('Failure 502.');
  });

  it('sem resposta: estado 0, RestErrors.Network', async () => {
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

  it('o HttpClient avisa as falhas (a apresentação trata a sessão vencida assim)', async () => {
    stubFetch(() => new Response(JSON.stringify({ code: 'sessao', message: 'Sessão encerrada.' }), { status: 401 }));
    const seen: [number, string | undefined][] = [];
    HttpClient.INSTANCE.onFailure = (error, session) => seen.push([error.status, session.token]);
    try {
      await expect(new UserGet().id(1).run({ token: 'velho' })).rejects.toBeInstanceOf(RestError);
    } finally {
      HttpClient.INSTANCE.onFailure = undefined;
    }
    expect(seen).toEqual([[401, 'velho']]);
  });

  it('definição estruturada cria o erro com ela', () => {
    const error = ThingQuery.Errors.Gone.error('Sumiu.');
    expect(error).toBeInstanceOf(RestError);
    expect(error.definition).toBe(ThingQuery.Errors.Gone);
    expect(error.is(ThingQuery.Errors.Gone)).toBe(true);
  });
});

describe('RestBinary', () => {
  it('é reconhecido pela forma (bytes + contentType)', () => {
    expect(isRestBinary({ bytes: new Uint8Array([1]), contentType: 'image/png' })).toBe(true);
    expect(isRestBinary({ bytes: '<svg/>', contentType: 'image/svg+xml', cache: true })).toBe(true);
    expect(isRestBinary({ items: [] })).toBe(false);
    expect(isRestBinary(null)).toBe(false);
  });
});

describe('ação de endereço (RestUrlAction)', () => {
  it('url() monta o endereço com a base da sessão ou do HttpClient, sem token; run não existe no cliente', async () => {
    expect(new FileGet().id(9).url({ baseUrl: 'https://x/api', token: 'segredo' })).toBe('https://x/api/arquivos/9');
    expect(new FileGet().id(9).url({})).toBe('/api/arquivos/9');
    expect(FileGet.prototype).toBeInstanceOf(RestUrlAction);
    expect(FileGet.profiles).toBe('public');
    expect(FileGet.simulated).toBe(false);
    await expect(new FileGet().id(9).run({})).rejects.toThrow(/url\(session\)/);
  });
});

describe('multipart', () => {
  it('file() monta FormData e o fetch o recebe sem Content-Type à mão', async () => {
    const calls = stubFetch(() => new Response(JSON.stringify([{ id: 1, name: 'a.txt', type: 'text/plain', size: 2 }]), { status: 201 }));
    const { files, status } = await new FileCreate().file(new Blob(['oi'], { type: 'text/plain' }), 'a.txt').run({ token: 't' });
    expect(status).toBe(201);
    expect(files[0]!.id).toBe(1);
    const body = calls[0]!.init.body as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect((body.get('file') as File).name).toBe('a.txt');
    expect(calls[0]!.init.headers).not.toHaveProperty('Content-Type');
  });
});

describe('reason', () => {
  it('is() compara pela reason quando a definição tem; os genéricos, por estado e código', () => {
    const taken = new RestError(409, { code: 'conflito', message: 'x', reason: 'users.login_taken' });
    expect(taken.is(UnitErrors.LoginTaken)).toBe(true);
    expect(taken.is(UnitErrors.DeleteSelf)).toBe(false);
    expect(taken.is(RestErrors.Conflict)).toBe(true);
    const old = new RestError(409, { code: 'conflito', message: 'x' });
    expect(old.is(UnitErrors.LoginTaken)).toBe(false);
    expect(old.is(RestErrors.Conflict)).toBe(true);
    expect(taken.toBody()).toEqual({ code: 'conflito', message: 'x', reason: 'users.login_taken' });
    expect(UnitErrors.LoginTaken.error('y').reason).toBe('users.login_taken');
  });
});
