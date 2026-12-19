/*
 * The suite's backends: the same suite runs over each one (the Vitest project picks by `PETSHOP_BACKEND`).
 *
 * - `pglite`: the `PersistenceBackend` over one PGlite session (`pgliteDatabase`), as the browser runs it.
 * - `pg`: the `PersistenceBackend` over a real PostgreSQL (`PETSHOP_PG_URL`), on a Node pool (`nodeDatabase`).
 * - `nest-pglite` / `nest-pg`: the same SQL databases, but the API is the NestJS application (`petshop-backend-nest`)
 *   in process, over real HTTP (`nest-api.ts`).
 *
 * The search side (`PETSHOP_SEARCH`: `orama`, `elastic` or `none`) is the store's (`search-sides.ts`). What a store is
 * copied from is built once per run (`prepared.ts`); each store is a copy of its own (`store.ts`).
 */
import pg from 'pg';
import type { PetshopApi } from 'petshop-backend-business';
import { createPersistenceApi, PersistenceBackend, type PersistenceBackendOptions } from 'petshop-backend-persistence';
import { afterEach, expect } from 'vitest';
import { CONFIG, TODAY } from './anchor';
import { afterTestFirst } from './cleanups';
import { nestApi } from './nest-api';
import { BACKEND } from './project';
import type { Store } from './store';
import type { TestOptions } from './test-options';

export { TODAY } from './anchor';
export { nestOn, type NestTestOptions } from './nest-api';
export { BACKEND, SEARCH } from './project';
export { deleteEsIndices } from './search-sides';
export { newStore, Store } from './store';
export type { TestOptions } from './test-options';

// :: Concurrent queries on the same connection

/**
 * `pg` warns about (and stops accepting in pg 9) a query issued to a client that already has another one queued: the
 * same condition as the warning (`_queryQueue.length > 0` outside pipeline mode), checked on every query, not only on
 * the first one in the process (Node's warning is emitted once). Each test over PostgreSQL fails if any happened.
 */
const concurrent: string[] = [];
const clientProto = pg.Client.prototype as unknown as { query: (...args: unknown[]) => unknown };
const originalQuery = clientProto.query;
clientProto.query = function (this: { _queryQueue?: unknown[]; pipeline?: boolean }, ...args: unknown[]) {
  if ((this._queryQueue?.length ?? 0) > 0 && !this.pipeline)
    concurrent.push(String(typeof args[0] === 'string' ? args[0] : (args[0] as { text?: string })?.text).slice(0, 120));
  return originalQuery.apply(this, args);
};
process.on('warning', (warning) => {
  if (warning.message.includes('already executing a query')) concurrent.push(warning.message);
});
afterEach(() => {
  const found = concurrent.splice(0);
  expect(found, 'concurrent queries on the same pg connection').toEqual([]);
});

// :: The APIs

/** The API over a store, with a fixed clock and no latency. */
export function apiOn(store: Store, extra: TestOptions = {}): PetshopApi {
  const { searchOutbox, ...server } = extra;
  const options = { today: () => TODAY, now: () => `${TODAY}T11:30`, config: CONFIG, ...server };
  if (BACKEND.startsWith('nest-')) return nestApi(store, options);
  const api = createPersistenceApi({
    database: store.database,
    ...(store.search && { search: store.search }),
    ...(searchOutbox && { searchOutbox }),
    ...options,
  });
  closeAfter(api.backend);
  return api;
}

/** Stops a backend's work in the background (the outbox's sweeper and retries) after the test. */
export function closeAfter(backend: PersistenceBackend): void {
  afterTestFirst(async () => backend.close());
}

/** The backend over a store (for the repository tests); `today` is the anchor of a load it would make. */
export function backendOn(store: Store, today = TODAY, searchOutbox?: PersistenceBackendOptions['searchOutbox']): PersistenceBackend {
  const backend = new PersistenceBackend({
    database: store.database,
    ...(store.search && { search: store.search }),
    ...(searchOutbox && { searchOutbox }),
    today: () => today,
    config: CONFIG,
  });
  closeAfter(backend);
  return backend;
}
