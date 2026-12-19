/*
 * The "store" (`Store`): a test database, with the search side beside it. It survives between API instances: two
 * APIs over the same store simulate F5 (or the worker / the server restarted). Every store is a copy of what the run
 * prepared once (`prepared.ts`), never the prepared thing itself, so a test that writes changes only its own:
 *
 * - `pglite` / `nest-pglite`: a PGlite opened over a copy of the ready database's data folder (`loadDataDir`), the
 *   file read once per test file. The SQL backend runs on it with `pgliteDatabase` (the `wdc-persistence-pglite`
 *   transactions, one request at a time), as the browser does; Nest on a pool that lends the one session.
 * - `pg` / `nest-pg`: a `CREATE DATABASE ... TEMPLATE` of the run's template database, on a Node pool
 *   (`nodeDatabase`).
 *
 * Stores created in a test are closed (and, on PostgreSQL, dropped) after it.
 */
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import type { SearchBackend } from 'petshop-backend-domain';
import { pgliteDatabase, type SqlDatabase } from 'petshop-backend-persistence';
import { nodeDatabase } from 'petshop-backend-persistence/node';
import { afterAll } from 'vitest';
import type { Connection, ConnectionPool } from 'wdc-persistence-node';
import { PgConnectionPool } from 'wdc-persistence-node/pg';
import { afterTest } from './cleanups';
import { PglitePool } from './pglite-pool';
import { BACKEND, prepared } from './project';
import { newSearch } from './search-sides';

/**
 * A test database, ready when the copy finishes: the pool (Nest, and the SQL backend on PostgreSQL) and the database
 * the SQL backend runs on (one per store: on PGlite, its transactions own the session).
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

// :: PGlite

let image: Promise<Blob> | undefined;

/** The ready database's data folder (prepared once per run), read once per test file. */
function pgliteImage(): Promise<Blob> {
  image ??= readFile(prepared('pgliteImage')).then((bytes) => new Blob([bytes]));
  return image;
}

function pgliteStore(): Store {
  const db = pgliteImage().then((dump) => PGlite.create({ loadDataDir: dump, extensions: { pg_trgm } }));
  afterTest(async () => (await db).close());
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

function pgStore(): Store {
  const name = `petshop_t_${tag}_${++pgCount}`;
  const pool = (async () => {
    await admin().query(`CREATE DATABASE ${name} TEMPLATE ${prepared('pgTemplate')}`);
    const created = new pg.Pool({ connectionString: urlOf(name), max: 8 });
    // cleanup drops the database with FORCE: idle clients drop with 57P01, which is expected
    created.on('error', () => undefined);
    return created;
  })();
  afterTest(async () => {
    await (await pool).end();
    await admin().query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  });
  return new Store(pool.then((created) => new PgConnectionPool(created)));
}

afterAll(async () => {
  await pgAdmin?.end();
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
