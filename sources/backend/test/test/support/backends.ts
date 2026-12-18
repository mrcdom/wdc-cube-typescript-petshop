/*
 * The suite's backends: the same suite runs over each one (the Vitest project picks by `PETSHOP_BACKEND`).
 *
 * - `pglite`: the `PersistenceBackend` over one PGlite session (`pgliteDatabase`: the `wdc-persistence-pglite`
 *   transactions, one request at a time), as the browser runs it. Each store is a copy of the ready database
 *   (`buildPgliteImage`, the image the self-contained build ships), made once per test file (`dumpDataDir` →
 *   `loadDataDir`).
 * - `pg`: the `PersistenceBackend` over a real PostgreSQL (`PETSHOP_PG_URL`), on a Node pool (`nodeDatabase`). The
 *   template is a database seeded once per file; each new store is a `CREATE DATABASE ... TEMPLATE` of it.
 *
 * - `nest-pglite` / `nest-pg`: the same SQL databases, but the API is the NestJS application (`petshop-backend-nest`)
 *   in process, listening on a free port; `handle(Request)` forwards the request over real HTTP (`fetch`). Nest runs on
 *   a Node pool (on PGlite, a pool that lends the one session, `pglite-pool.ts`).
 *
 * - The search side (`PETSHOP_SEARCH`): `orama` (an index in memory) or `elastic` (indexes of its own on
 *   `PETSHOP_ES_URL`, under a prefix of its own: every index of the prefix is deleted after the test), one per store:
 *   it lives beside the database, so the APIs over a store share it; built from the database at the first start — on
 *   Elasticsearch, cloned from the indexes built once per file with the template database (the physical index behind
 *   each of the template's aliases, cloned with the store's alias; the five indexes of every store, built each time,
 *   weighed on the node with the projects side by side). `none`: everything over SQL.
 *
 * The "store" (`Store`) is the database, which survives between API instances: two APIs over the same store simulate
 * F5 (or the worker / the server restarted). Stores created in a test are closed (and, on PostgreSQL, dropped) after
 * it.
 */
import { Client as EsClient } from '@elastic/elasticsearch';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import pg from 'pg';
import type { PetshopApi, ServerOptions } from 'petshop-backend-business';
import {
  buildPgliteImage,
  createPersistenceApi,
  PersistenceBackend,
  type PersistenceBackendOptions,
  PGLITE_IMAGE_OPTIONS,
  pgliteDatabase,
  type SqlDatabase,
} from 'petshop-backend-persistence';
import { nodeDatabase } from 'petshop-backend-persistence/node';
import type { SearchBackend } from 'petshop-backend-domain';
import { CUSTOMERS_INDEX, oramaSearch, PETS_INDEX, PRODUCTS_INDEX, SALES_INDEX, VISITS_INDEX } from 'petshop-backend-search';
import { elasticSearch, indexAlias, indexVersion, physicalIndex } from 'petshop-backend-search/node';
import { afterAll, afterEach, expect } from 'vitest';
import type { Connection, ConnectionPool } from 'wdc-persistence-node';
import { PgConnectionPool } from 'wdc-persistence-node/pg';
import { PglitePool } from './pglite-pool';
import { createPetshopApp, type PetshopNestAppOptions } from 'petshop-backend-nest';
import type { AddressInfo } from 'node:net';
import type { Server as HttpServer } from 'node:http';

/** The tests' anchor date. */
export const TODAY = '2026-12-04';

/** This run's backend. */
export const BACKEND = (process.env['PETSHOP_BACKEND'] ?? 'pglite') as 'pglite' | 'pg' | 'nest-pglite' | 'nest-pg';

/** This run's search side. */
export const SEARCH = (process.env['PETSHOP_SEARCH'] || 'none') as 'none' | 'orama' | 'elastic';

/** Demo configuration in the tests: no latency. */
const CONFIG = { latencyMin: 0, latencyMax: 0 };

/**
 * A test database, ready when the template copy finishes: the pool (Nest, and the SQL backend on PostgreSQL) and the
 * database the SQL backend runs on (one per store: on PGlite, its transactions own the session).
 */
export class Store {
  readonly pool: ConnectionPool;
  readonly database: SqlDatabase;
  /** The run's search side over this database (`SEARCH`); absent without one. */
  readonly search: SearchBackend | undefined = newSearch();
  /** `database`: default, the Node pool's. */
  constructor(ready: Promise<ConnectionPool>, database?: SqlDatabase) {
    this.pool = { acquire: async (): Promise<Connection> => (await ready).acquire() };
    this.database = database ?? nodeDatabase(this.pool);
  }
}

// :: The search side

const ES_URL = process.env['PETSHOP_ES_URL'];
let esClient: EsClient | undefined;
let esCount = 0;

/** The logical indexes of a search side over Elasticsearch: the products, the customers, the pets, the sales and the visits. */
const ES_KEYS = [PRODUCTS_INDEX, CUSTOMERS_INDEX, PETS_INDEX, SALES_INDEX, VISITS_INDEX];

/** Every physical index of a prefix (behind an alias or not). */
async function esIndicesOf(client: EsClient, prefix: string): Promise<string[]> {
  return Object.keys(await client.indices.get({ index: `${prefix}*`, features: ['aliases'] }));
}

/** Deletes every index of a prefix. */
export async function deleteEsIndices(client: EsClient, prefix: string): Promise<void> {
  const names = await esIndicesOf(client, prefix);
  if (names.length > 0) await client.indices.delete({ index: names, ignore_unavailable: true });
}

/** The prefix of the indexes built once per file over the template database (`pgModel`), cloned for each store. */
const ES_TEMPLATE = () => `petshop-tpl-${tag}-`;

/**
 * A new search side of the run's kind (an Elasticsearch one has indices of its own, deleted after the test). Over
 * PostgreSQL, the indexes of a new store are clones of the template's (built once per file with the template
 * database, as the store is a copy of it): its start finds them full, as a copy of the database finds the seed.
 */
function newSearch(): SearchBackend | undefined {
  switch (SEARCH) {
    case 'none':
      return undefined;
    case 'orama':
      return oramaSearch();
    case 'elastic': {
      if (!ES_URL) throw new Error('PETSHOP_SEARCH=elastic requires PETSHOP_ES_URL');
      const client = (esClient ??= new EsClient({ node: ES_URL }));
      const prefix = `petshop-t-${tag}-${++esCount}-`;
      const side = elasticSearch({ client, indexPrefix: prefix });
      let cloned: Promise<void> | undefined;
      const clone = () =>
        (cloned ??= (async () => {
          if (BACKEND !== 'pg' && BACKEND !== 'nest-pg') return;
          await pgModel();
          const version = indexVersion();
          await Promise.all(
            ES_KEYS.map(async (key) => {
              const [source] = Object.keys(await client.indices.getAlias({ name: indexAlias(ES_TEMPLATE(), key) }));
              await client.indices.clone({
                index: source!,
                target: physicalIndex(prefix, key, version, Date.now()),
                settings: { 'index.blocks.write': false } as never,
                aliases: { [indexAlias(prefix, key)]: {} },
              });
            }),
          );
        })());
      cleanups.push(async () => {
        await cloned?.catch(() => undefined);
        await deleteEsIndices(client, prefix);
      });
      return {
        engine: side.engine,
        facts: side.facts,
        open: (repo) => side.open(repo),
        ready: async (repo) => {
          await clone();
          return side.ready(repo);
        },
        changed: (repo, changes) => side.changed(repo, changes),
        rebuild: (repo) => side.rebuild(repo),
        probe: () => side.probe(),
      };
    }
  }
}

afterAll(async () => {
  if (esTemplateBuilt && esClient) await deleteEsIndices(esClient, ES_TEMPLATE());
  // the stores' indexes a test left (one that timed out while a build of its own still ran past its cleanup)
  if (esClient) await deleteEsIndices(esClient, `petshop-t-${tag}-`).catch(() => undefined);
  await esClient?.close();
});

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

let pgliteTemplate: Promise<Blob> | undefined;

/** The ready database (the self-contained build's image, at the tests' anchor): made once per test file. */
function pgliteModel(): Promise<Blob> {
  pgliteTemplate ??= (async () => {
    const db = await PGlite.create({ ...PGLITE_IMAGE_OPTIONS, extensions: { pg_trgm } });
    await buildPgliteImage(db, { today: () => TODAY, config: CONFIG });
    const dump = await db.dumpDataDir('none');
    await db.close();
    return dump;
  })();
  return pgliteTemplate;
}

function pgliteStore(): Store {
  const db = pgliteModel().then((dump) => PGlite.create({ loadDataDir: dump, extensions: { pg_trgm } }));
  cleanups.push(async () => (await db).close());
  // the database is ready when the copy is: its statements wait for it. Nest runs on a pool over it instead
  return new Store(
    db.then((ready) => new PglitePool(ready)),
    BACKEND === 'pglite' ? pgliteDatabase(db) : undefined,
  );
}

// :: PostgreSQL

const PG_URL = process.env['PETSHOP_PG_URL'];
const tag = `${process.pid}_${Math.random().toString(36).slice(2, 8)}`;
let pgAdmin: pg.Pool | undefined;
let pgTemplate: Promise<string> | undefined;
let pgCount = 0;
/** Whether this file built the template's indexes (deleted after it). */
let esTemplateBuilt = false;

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
      // with Elasticsearch, the indexes the stores clone, built from the template
      const search = SEARCH === 'elastic' ? elasticSearch({ client: (esClient ??= new EsClient({ node: ES_URL! })), indexPrefix: ES_TEMPLATE() }) : undefined;
      esTemplateBuilt ||= search !== undefined;
      const template = new PersistenceBackend({
        database: nodeDatabase(new PgConnectionPool(pool)),
        today: () => TODAY,
        config: CONFIG,
        ...(search && { search }),
      });
      await template.ready();
      template.close();
      // a clone's source takes no writes
      if (search)
        await esClient!.indices.putSettings({ index: ES_KEYS.map((key) => indexAlias(ES_TEMPLATE(), key)), settings: { 'index.blocks.write': true } });
    } finally {
      await pool.end();
    }
    return name;
  })();
  return pgTemplate;
}

function pgStore(): Store {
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
  return new Store(pool.then((created) => new PgConnectionPool(created)));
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
    case 'pglite':
    case 'nest-pglite':
      return pgliteStore();
    case 'pg':
    case 'nest-pg':
      if (!PG_URL) throw new Error('PETSHOP_BACKEND=pg requires PETSHOP_PG_URL');
      return pgStore();
  }
}

/**
 * Test API options beyond the fixed ones (clock, sleep, secret; the demo's today and now, the fixed ones by default),
 * and the outbox's drains (`searchOutbox`: the SQL backends only, not Nest's).
 */
export type TestOptions = Pick<ServerOptions, 'clock' | 'sleep' | 'secret' | 'today' | 'now'> & Pick<PersistenceBackendOptions, 'searchOutbox'>;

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
  cleanups.unshift(async () => backend.close());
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

// :: Nest

/** The API over the in-process Nest application: the request goes over HTTP (`fetch`) to a free port on 127.0.0.1. */
function nestApi(store: Store, options: ServerOptions & { config: typeof CONFIG }): PetshopApi {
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
  cleanups.unshift(async () => {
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
