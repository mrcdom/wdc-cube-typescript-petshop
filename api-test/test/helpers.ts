/*
 * Ajudantes dos testes: a API em processo (o roteador do núcleo sobre os dados em memória), com relógio fixo e
 * sem latência.
 */
import { DEMO_PASSWORD, type Session } from 'petshop-contract';
import type { PetshopApi } from 'petshop-core';
import { createMemoryApi, MemoryJournal, type Journal } from 'petshop-data-memory';

/** Data-âncora dos testes. */
export const TODAY = '2026-12-04';

/** API de teste sobre um diário (padrão: novo, em memória). */
export function testApi(journal: Journal = new MemoryJournal(), extra: { clock?: () => number; sleep?: (ms: number) => Promise<void> } = {}): PetshopApi {
  return createMemoryApi({ journal, today: () => TODAY, now: () => `${TODAY}T11:30`, config: { latencyMin: 0, latencyMax: 0 }, ...extra });
}

/** Cliente de teste: chama a API com o token guardado. */
export class Client {
  token: string | undefined;

  constructor(readonly api: PetshopApi) {}

  async call(method: string, path: string, body?: unknown, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.token) headers.set('Authorization', `Bearer ${this.token}`);
    // os testes conferem os textos em pt-BR; quem quer outro idioma (ou nenhum) passa o cabeçalho
    if (!headers.has('Accept-Language')) headers.set('Accept-Language', 'pt-BR');
    if (body !== undefined && !(body instanceof FormData) && typeof body !== 'string') headers.set('Content-Type', 'application/json');
    const payload = body === undefined ? undefined : body instanceof FormData || typeof body === 'string' ? body : JSON.stringify(body);
    return this.api.handle(new Request(`http://localhost/api${path}`, { method, headers, ...(payload !== undefined && { body: payload }) }));
  }

  /** Chama e devolve o JSON, conferindo o estado. */
  async json<T = any>(method: string, path: string, body?: unknown, status = 200): Promise<T> {
    const response = await this.call(method, path, body);
    const text = await response.text();
    if (response.status !== status) throw new Error(`${method} ${path}: esperado ${status}, veio ${response.status} ${text}`);
    return (text ? JSON.parse(text) : undefined) as T;
  }

  async signIn(login = 'ana'): Promise<Session> {
    const session = await this.json<Session>('POST', '/sessao', { login, password: DEMO_PASSWORD });
    this.token = session.token;
    return session;
  }
}

/** Cliente já autenticado. */
export async function signedIn(api: PetshopApi = testApi(), login = 'ana'): Promise<Client> {
  const client = new Client(api);
  await client.signIn(login);
  return client;
}
