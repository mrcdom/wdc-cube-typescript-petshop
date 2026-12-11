/*
 * The suite's backends: the same suite runs over each one (the Vitest project picks by `PETSHOP_BACKEND`).
 *
 * - `memory`: the `MemoryBackend` over an in-memory journal (`MemoryJournal`).
 * - `pglite`: the `PersistenceBackend` over a PGlite. The seed is loaded once per test file into a template database;
 *   each new store is a copy of it (`dumpDataDir` → `loadDataDir`).
 * - `pg`: the `PersistenceBackend` over a real PostgreSQL (`PETSHOP_PG_URL`). The template is a database seeded once per
 *   file; each new store is a `CREATE DATABASE ... TEMPLATE` of it.
 *
 * - `nest-pglite` / `nest-pg`: the same SQL databases, but the API is the NestJS application (`petshop-backend-nest`)
 *   in process, listening on a free port; `handle(Request)` forwards the request over real HTTP (`fetch`).
 *
 * The "store" (`Store`) is what survives between API instances: the journal in memory, the database in SQL. Two APIs
 * over the same store simulate F5 (or the worker / the server restarted). Stores created in a test are closed (and,
 * on PostgreSQL, dropped) after it.
 */
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import type { PetshopBackend } from 'petshop-backend-domain';
import type { PetshopApi, ServerOptions } from 'petshop-backend-business';
import { createMemoryApi, MemoryBackend, MemoryJournal } from 'petshop-backend-memory';
import { createPersistenceApi, PersistenceBackend } from 'petshop-backend-persistence';
import { afterAll, afterEach, expect } from 'vitest';
import type { Connection, ConnectionPool } from 'wdc-framework-persistence';
import { PgConnectionPool } from 'wdc-framework-persistence/pg';
import { PglitePool } from './pglite-pool';
import { createPetshopApp } from 'petshop-backend-nest';
import type { AddressInfo } from 'node:net';
import type { Server as HttpServer } from 'node:http';

/** The tests' anchor date. */
export const TODAY = '2026-12-04';

/** This run's backend. */
export const BACKEND = (process.env['PETSHOP_BACKEND'] ?? 'memory') as 'memory' | 'pglite' | 'pg' | 'nest-pglite' | 'nest-pg';

/** Demo configuration in the tests: no latency. */
const CONFIG = { latencyMin: 0, latencyMax: 0 };

/** A store: the journal (memory) or the database (SQL). */
export type Store = MemoryJournal | SqlStore;

/** A test SQL database: the pool is ready when the template copy finishes. */
export class SqlStore {
  readonly pool: ConnectionPool;
  constructor(readonly ready: Promise<ConnectionPool>) {
    this.pool = { acquire: async (): Promise<Connection> => (await ready).acquire() };
  }
}

const cleanups: (() => Promise<void>)[] = [];
afterEach(async () => {
  const pending = cleanups.splice(0);
  await Promise.all(pending.map((cleanup) => cleanup().catch(() => undefined)));
});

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

// :: PGlite

let pgliteTemplate: Promise<File | Blob> | undefined;

/** The PGlite template database: migrated and seeded (once per test file). */
function pgliteModel(): Promise<File | Blob> {
  pgliteTemplate ??= (async () => {
    const db = await PGlite.create();
    await new PersistenceBackend({ pool: new PglitePool(db), today: () => TODAY, config: CONFIG }).ready();
    const dump = await db.dumpDataDir('none');
    await db.close();
    return dump;
  })();
  return pgliteTemplate;
}

function pgliteStore(): SqlStore {
  const db = pgliteModel().then((dump) => PGlite.create({ loadDataDir: dump }));
  cleanups.push(async () => (await db).close());
  return new SqlStore(db.then((ready) => new PglitePool(ready)));
}

// :: PostgreSQL

const PG_URL = process.env['PETSHOP_PG_URL'];
const tag = `${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
let pgAdmin: pg.Pool | undefined;
let pgTemplate: Promise<string> | undefined;
let pgCount = 0;

const urlOf = (database: string) => {
  const url = new URL(PG_URL!);
  url.pathname = `/${database}`;
  return url.toString();
};

function admin(): pg.Pool {
  pgAdmin ??= new pg.Pool({ connectionString: PG_URL, max: 2 });
  return pgAdmin;
}

/** The PostgreSQL template database: created, migrated and seeded once per file; no connections afterwards (it is the TEMPLATE). */
function pgModel(): Promise<string> {
  pgTemplate ??= (async () => {
    const name = `petshop_tpl_${tag}`;
    await admin().query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await admin().query(`CREATE DATABASE ${name}`);
    const pool = new pg.Pool({ connectionString: urlOf(name), max: 4 });
    try {
      await new PersistenceBackend({ pool: new PgConnectionPool(pool), today: () => TODAY, config: CONFIG }).ready();
    } finally {
      await pool.end();
    }
    return name;
  })();
  return pgTemplate;
}

function pgStore(): SqlStore {
  const name = `petshop_t_${tag}_${++pgCount}`;
  const pool = pgModel().then(async (template) => {
    await admin().query(`CREATE DATABASE ${name} TEMPLATE ${template}`);
    const created = new pg.Pool({ connectionString: urlOf(name), max: 8 });
    // cleanup drops the database with FORCE: idle clients drop with 57P01, which is expected
    created.on('error', () => undefined);
    return created;
  });
  cleanups.push(async () => {
    await (await pool).end();
    await admin().query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  });
  return new SqlStore(pool.then((ready) => new PgConnectionPool(ready)));
}

afterAll(async () => {
  if (!pgAdmin) return;
  if (pgTemplate) await admin().query(`DROP DATABASE IF EXISTS ${await pgTemplate} WITH (FORCE)`);
  await pgAdmin.end();
});

// :: Common

/** A new store (the seed at the tests' anchor, unchanged). */
export function newStore(): Store {
  switch (BACKEND) {
    case 'memory':
      return new MemoryJournal();
    case 'pglite':
    case 'nest-pglite':
      return pgliteStore();
    case 'pg':
    case 'nest-pg':
      if (!PG_URL) throw new Error('PETSHOP_BACKEND=pg requires PETSHOP_PG_URL');
      return pgStore();
  }
}

/** Test API options beyond the fixed ones (clock, sleep). */
export type TestOptions = Pick<ServerOptions, 'clock' | 'sleep' | 'secret'>;

/** The API over a store, with a fixed clock and no latency. */
export function apiOn(store: Store, extra: TestOptions = {}): PetshopApi {
  const options = { today: () => TODAY, now: () => `${TODAY}T11:30`, config: CONFIG, ...extra };
  if (store instanceof MemoryJournal) return createMemoryApi({ journal: store, ...options });
  return BACKEND.startsWith('nest-') ? nestApi(store, options) : createPersistenceApi({ pool: store.pool, ...options });
}

/** The backend over a store (for the repository tests). */
export function backendOn(store: Store): PetshopBackend {
  return store instanceof MemoryJournal
    ? new MemoryBackend({ journal: store, today: () => TODAY, config: CONFIG })
    : new PersistenceBackend({ pool: store.pool, today: () => TODAY, config: CONFIG });
}

// :: Nest

/** The API over the in-process Nest application: the request goes over HTTP (`fetch`) to a free port on 127.0.0.1. */
function nestApi(store: SqlStore, options: ServerOptions & { config: typeof CONFIG }): PetshopApi {
  const started = (async () => {
    const nest = await createPetshopApp({ pool: store.pool, logger: ['error'], ...options });
    const http = nest.app.getHttpServer() as HttpServer;
    await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
    cleanups.unshift(async () => {
      http.closeAllConnections();
      await nest.app.close();
    });
    return { nest, origin: `http://127.0.0.1:${(http.address() as AddressInfo).port}` };
  })();
  // the core server (tasks, clock) only exists after startup; tests that use it wait for a request first
  const api: PetshopApi = {
    get server(): never {
      throw new Error('Nest API: use HTTP requests');
    },
    async handle(request) {
      const { origin } = await started;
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
  return api;
}
