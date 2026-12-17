/*
 * The actions' implementations as their listeners (`ApiImpl`, installed at the server's boot): the server's own code
 * runs an action as the client does (`new CampaignGet({ id }).run(serverSession)`) and it runs in the process — no
 * request, in the caller's context (its repo, its transaction), with the implementation's errors as they are thrown;
 * a client session in the same process (the tests, the page's API of the disk build) still goes over the network; an
 * implementation calls another one in the process (`CampaignAudience` reads the campaign with `CampaignGet`).
 */
import { CampaignAudience, CampaignCreate, CampaignGet, DEMO_PASSWORD, HTTP_LISTENER, SessionCreate, type Session } from 'petshop-shared-api';
import { ApiImpl, CampaignGetImpl, HttpError, SERVER_API, ServerSession, Translator } from 'petshop-backend-business';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BACKEND, testApi } from '../support/helpers';

/** Nest serves over HTTP: the tests' API has no core server to open a session of the server's code over. */
const coreServer = !BACKEND.startsWith('nest-');

/** Own base: only the actions' requests go to the in-process API. */
const BASE = 'http://server-api.test/api';

let api: ReturnType<typeof testApi> | undefined;
let requests: string[];

/** The test's API, created on its first use: a test that does not call it starts no server. */
const theApi = () => (api ??= testApi());

beforeEach(() => {
  api = undefined;
  requests = [];
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => {
    if (!url.startsWith(BASE)) return realFetch(url, init);
    requests.push(`${init?.method ?? 'GET'} ${url.slice(BASE.length)}`);
    return theApi().handle(new Request(url.replace('http://server-api.test', 'http://localhost'), init));
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** A session of the server's own code, in a request context of its own (the language, no user). */
async function serverSession(): Promise<ServerSession> {
  const { server } = theApi();
  await server.ready();
  const repo = server.backend.open(server.context(Translator.of('pt-BR'), null));
  return new ServerSession({ acceptLanguage: 'pt-BR' }, null, { repo, server });
}

async function signIn(): Promise<Session> {
  const { session } = await new SessionCreate({ fields: { login: 'ana', password: DEMO_PASSWORD } }).run({ locale: 'pt-BR', baseUrl: BASE });
  return { token: session.token, locale: 'pt-BR', baseUrl: BASE };
}

describe('the actions run by the server, in the process', () => {
  it("the server's boot installs the implementations as the actions' listeners", async () => {
    // a request: the server has booted
    await signIn();
    expect(CampaignGet.listener).toBeInstanceOf(CampaignGetImpl);
    expect(CampaignAudience.listener).toBeInstanceOf(ApiImpl);
    // every action has its implementation, one per action, installed as its listener
    expect(new Set(SERVER_API.map((impl) => impl.action)).size).toBe(SERVER_API.length);
    for (const impl of SERVER_API) expect(impl.action.listener, impl.action.name).toBe(impl);
    expect(SERVER_API.some((impl) => impl.action.listener === HTTP_LISTENER)).toBe(false);
  });

  it.runIf(coreServer)("a server session runs the implementation with no request: the same Outcome, the implementation's errors", async () => {
    const ana = await signIn();
    const viaNetwork = await new CampaignGet({ id: 1 }).run(ana);
    requests = [];
    const session = await serverSession();
    const inProcess = await new CampaignGet({ id: 1 }).run(session);
    expect(requests).toEqual([]);
    expect(inProcess.campaign).toEqual(viaNetwork.campaign);
    expect(inProcess.status).toBe(200);
    const missing = await new CampaignGet({ id: 999_999 }).run(session).catch((error: unknown) => error);
    expect(missing).toBeInstanceOf(HttpError);
    expect(missing).toMatchObject({ status: 404, code: CampaignGet.Errors.NotFound.code });
  });

  it.runIf(coreServer)("in the caller's context: an action run inside its transaction sees, and loses, what it wrote", async () => {
    const session = await serverSession();
    let id = 0;
    const rolledBack = new Error('rolled back');
    await expect(
      session.repo.transactions.required(async () => {
        const created = await new CampaignCreate({ fields: { title: 'In the process', html: '<p>oi</p>', audienceFilter: 'marketing=1' } }).run(session);
        expect(created.status).toBe(201);
        id = created.campaign.id;
        expect((await new CampaignGet({ id }).run(session)).campaign.title).toBe('In the process');
        throw rolledBack;
      }),
    ).rejects.toBe(rolledBack);
    expect(requests).toEqual([]);
    await expect(new CampaignGet({ id }).run(session)).rejects.toMatchObject({ status: 404 });
  });

  it('a client session in the same process goes over the network; the implementation then calls another in the process', async () => {
    const ana = await signIn();
    const inProcess = vi.spyOn(CampaignGetImpl.prototype, 'execute');
    requests = [];
    const { preview } = await new CampaignAudience({ id: 1 }).run(ana);
    expect(preview.total).toBeGreaterThanOrEqual(preview.sample.length);
    // one request: the audience's; the campaign it reads (CampaignGet) ran in the process
    expect(requests).toEqual(['POST /campaigns/1/audience']);
    expect(inProcess).toHaveBeenCalledTimes(1);
    expect(inProcess.mock.calls[0]![1]).toBeInstanceOf(ServerSession);
  });
});
