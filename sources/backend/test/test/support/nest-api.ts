/*
 * The API over the in-process Nest application (`nest-pglite` / `nest-pg`): listening on a free port on 127.0.0.1,
 * `handle(Request)` forwards the request over real HTTP (`fetch`). Nest runs on the store's pool (on PGlite, a pool
 * that lends the one session, `pglite-pool.ts`).
 */
import type { Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { PetshopApi, ServerOptions } from 'petshop-backend-business';
import { createPetshopApp, type PetshopNestAppOptions } from 'petshop-backend-nest';
import type { PersistenceBackend } from 'petshop-backend-persistence';
import { CONFIG, TODAY } from './anchor';
import { afterTestFirst } from './cleanups';
import type { Store } from './store';
import type { TestOptions } from './test-options';

/** The API over the in-process Nest application: the request goes over HTTP (`fetch`) to a free port on 127.0.0.1. */
export function nestApi(store: Store, options: ServerOptions & { config: typeof CONFIG }): PetshopApi {
  const started = startNest(store, { ...options, ...(store.search && { search: store.search }) });
  // the core server (tasks, clock) only exists after startup; tests that use it wait for a request first
  return {
    get server(): never {
      throw new Error('Nest API: use HTTP requests');
    },
    async handle(request) {
      return (await started).handle(request);
    },
  };
}

/** The options of `nestOn`: a search side of the test's own, and the backoff of its retries. */
export type NestTestOptions = TestOptions & Pick<PetshopNestAppOptions, 'search' | 'searchRetry'>;

/** The in-process Nest application over a store, with the test's options; its API (over HTTP) and its backend. */
export async function nestOn(store: Store, extra: NestTestOptions = {}): Promise<{ api: PetshopApi; backend: PersistenceBackend }> {
  const nest = await startNest(store, { today: () => TODAY, now: () => `${TODAY}T11:30`, config: CONFIG, ...extra });
  return {
    api: {
      get server(): never {
        throw new Error('Nest API: use HTTP requests');
      },
      handle: (request) => nest.handle(request),
    },
    backend: nest.backend,
  };
}

/** Starts the Nest application over a store, listening on a free port (closed after the test). */
async function startNest(
  store: Store,
  options: Omit<PetshopNestAppOptions, 'pool' | 'logger'>,
): Promise<{ backend: PersistenceBackend; handle: (request: Request) => Promise<Response> }> {
  const nest = await createPetshopApp({ pool: store.pool, logger: ['error'], ...options });
  const http = nest.app.getHttpServer() as HttpServer;
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
  afterTestFirst(async () => {
    http.closeAllConnections();
    await nest.app.close();
  });
  const origin = `http://127.0.0.1:${(http.address() as AddressInfo).port}`;
  return {
    backend: nest.backend,
    async handle(request) {
      const url = new URL(request.url);
      const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
      return fetch(`${origin}${url.pathname}${url.search}`, {
        method: request.method,
        headers: request.headers,
        ...(body && body.byteLength > 0 && { body }),
        redirect: 'manual',
      });
    },
  };
}
