/*
 * Test helpers: the in-process API (the core router over the run's backend, see `backends.ts`), with a fixed clock
 * and no latency.
 */
import { DEMO_PASSWORD, type UserSession } from 'petshop-shared-api';
import type { PetshopApi } from 'petshop-backend-business';
import { apiOn, newStore, type Store, type TestOptions } from './backends';

export { BACKEND, newStore, TODAY, type Store } from './backends';

/** Test API over a store (default: a new one, with the seed). */
export function testApi(store: Store = newStore(), extra: TestOptions = {}): PetshopApi {
  return apiOn(store, extra);
}

/** Test client: calls the API with the stored token. */
export class Client {
  token: string | undefined;

  constructor(readonly api: PetshopApi) {}

  async call(method: string, path: string, body?: unknown, init: RequestInit = {}): Promise<Response> {
    const headers = new Headers(init.headers);
    if (this.token) headers.set('Authorization', `Bearer ${this.token}`);
    // the tests check the pt-BR texts; whoever wants another language (or none) passes the header
    if (!headers.has('Accept-Language')) headers.set('Accept-Language', 'pt-BR');
    if (body !== undefined && !(body instanceof FormData) && typeof body !== 'string') headers.set('Content-Type', 'application/json');
    const payload = body === undefined ? undefined : body instanceof FormData || typeof body === 'string' ? body : JSON.stringify(body);
    return this.api.handle(new Request(`http://localhost/api${path}`, { method, headers, ...(payload !== undefined && { body: payload }) }));
  }

  /** Calls and returns the JSON, checking the status. */
  // oxlint-disable-next-line typescript/no-explicit-any -- the suite reads the API's raw JSON loosely (116 untyped calls); a caller wanting a shape passes T
  async json<T = any>(method: string, path: string, body?: unknown, status = 200): Promise<T> {
    const response = await this.call(method, path, body);
    const text = await response.text();
    if (response.status !== status) throw new Error(`${method} ${path}: expected ${status}, got ${response.status} ${text}`);
    return (text ? JSON.parse(text) : undefined) as T;
  }

  async signIn(login = 'ana'): Promise<UserSession> {
    const session = await this.json<UserSession>('POST', '/session', { login, password: DEMO_PASSWORD });
    this.token = session.token;
    return session;
  }
}

/** An already signed-in client. */
export async function signedIn(api: PetshopApi = testApi(), login = 'ana'): Promise<Client> {
  const client = new Client(api);
  await client.signIn(login);
  return client;
}
