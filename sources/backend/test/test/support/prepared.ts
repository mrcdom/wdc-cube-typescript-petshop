/*
 * What the run builds once (in Vitest's main process, from `global-setup.ts`), for every file of every project to copy:
 *
 * - **The ready PGlite database** (`buildPgliteImage`, the image the self-contained build ships): its data folder
 *   (`dumpDataDir`) written to a file of the run; each file reads it once and each store is a PGlite opened over a copy
 *   of it (`loadDataDir`). Before, each file built it (migrations, the whole seed, `VACUUM FULL`).
 * - **The Orama build, recorded** (with `PETSHOP_SEARCH=orama`): the index built once from a copy of that database,
 *   its writes to the executor (`createIndex`, `bulk`...) recorded in order; a store's search side replays them into
 *   its own executor before its start, which then finds the index full, as a copy of the database finds the seed. The
 *   replay skips the build's SQL reads and the documents' assembly (two thirds of the build); Orama keeps no snapshot to
 *   copy, so the inserts themselves are made again for each store.
 * - **The PostgreSQL template database** (with `PETSHOP_PG_URL`): created, migrated and seeded once; each store is a
 *   `CREATE DATABASE ... TEMPLATE` of it. With Elasticsearch, the template is seeded with the search side over indexes
 *   of the run's own prefix, write-blocked afterwards: each store's indexes are `indices.clone`s of them.
 *
 * Shared, but never written: the image and the recording are files read into a new database and a new index; the
 * template database takes no connection after its seed; the template indexes take no writes. A test that writes does so
 * on its store's own copy (its database, its executor or its cloned indexes), dropped after it. Shared across the
 * projects of one run too (a projects' setup finds what another one already built), and removed at the run's end.
 */
import { Client as EsClient } from '@elastic/elasticsearch';
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';
import pg from 'pg';
import { buildPgliteImage, PersistenceBackend, PGLITE_IMAGE_OPTIONS, pgliteDatabase } from 'petshop-backend-persistence';
import { nodeDatabase } from 'petshop-backend-persistence/node';
import { CUSTOMERS_INDEX, PETS_INDEX, PetshopSearchBackend, PRODUCTS_INDEX, SALES_INDEX, VISITS_INDEX, oramaSearch } from 'petshop-backend-search';
import { elasticSearch, indexAlias } from 'petshop-backend-search/node';
import { PgConnectionPool } from 'wdc-persistence-node/pg';
import { CONFIG, TODAY, type BackendKind, type SearchKind } from './anchor';

/** What the run prepared, handed to the files (`inject('petshopPrepared')`). */
export interface Prepared {
  /** The file of the ready PGlite database's data folder. */
  readonly pgliteImage?: string;
  /** The file of the Orama build's recorded writes. */
  readonly oramaBuild?: string;
  /** The PostgreSQL template database's name. */
  readonly pgTemplate?: string;
  /** The prefix of the template indexes on Elasticsearch (behind the template's aliases). */
  readonly esTemplate?: string;
}

declare module 'vitest' {
  interface ProvidedContext {
    petshopPrepared: Prepared;
  }
}

/** The logical indexes of a search side over Elasticsearch: the products, the customers, the pets, the sales and the visits. */
export const ES_KEYS = [PRODUCTS_INDEX, CUSTOMERS_INDEX, PETS_INDEX, SALES_INDEX, VISITS_INDEX];

/** An executor's writes, in the order the build made them. */
export type RecordedWrite = readonly [method: string, args: readonly unknown[]];

/** The executor's methods that change it (the build's reads are not recorded). */
const WRITES = new Set(['createIndex', 'index', 'update', 'delete', 'deleteByQuery', 'bulk']);

/** Replays a recorded build into an executor: the same writes, in the same order. */
export async function replay(executor: object, writes: readonly RecordedWrite[]): Promise<void> {
  const methods = executor as Record<string, (...args: readonly unknown[]) => Promise<unknown>>;
  for (const [method, args] of writes) await methods[method]!(...args);
}

/** Reads a recorded build (`v8.serialize`: the documents as the build gave them, `undefined` and dates kept). */
export async function readRecording(path: string): Promise<readonly RecordedWrite[]> {
  return deserialize(await readFile(path)) as RecordedWrite[];
}

// :: The run's state, shared by the projects' setups (one main process)

interface RunState {
  /** The run's names: its template database, its template indexes, its folder. */
  readonly tag: string;
  dir?: Promise<string>;
  readonly built: Map<string, Promise<string>>;
  /** What to undo at the end, by key (an index prefix, a database). */
  readonly undo: Map<string, () => Promise<void>>;
  users: number;
}

// each project loads this module anew: what the projects share lives on the process
const RUN_KEY = Symbol.for('petshop-backend-test.prepared');
const fresh: RunState = { tag: `${process.pid}_${Math.random().toString(36).slice(2, 8)}`, built: new Map(), undo: new Map(), users: 0 };
const run: RunState = ((globalThis as Record<symbol, RunState | undefined>)[RUN_KEY] ??= fresh);

/** Builds a thing once per run (by key), whichever project asks first. */
function once(key: string, build: () => Promise<string>): Promise<string> {
  let built = run.built.get(key);
  if (!built) {
    built = build();
    run.built.set(key, built);
  }
  return built;
}

function runDir(): Promise<string> {
  run.dir ??= mkdtemp(join(tmpdir(), 'petshop-test-'));
  return run.dir;
}

// :: PGlite

function pgliteImage(): Promise<string> {
  return once('pglite-image', async () => {
    const db = await PGlite.create({ ...PGLITE_IMAGE_OPTIONS, extensions: { pg_trgm } });
    await buildPgliteImage(db, { today: () => TODAY, config: CONFIG });
    const dump = await db.dumpDataDir('none');
    await db.close();
    const path = join(await runDir(), 'image.pgdata');
    await writeFile(path, new Uint8Array(await dump.arrayBuffer()));
    return path;
  });
}

function oramaBuild(): Promise<string> {
  return once('orama-build', async () => {
    const image = await readFile(await pgliteImage());
    const db = await PGlite.create({ loadDataDir: new Blob([image]), extensions: { pg_trgm } });
    const writes: RecordedWrite[] = [];
    const executor = oramaSearch().executor;
    const recorder = new Proxy(executor, {
      get(target, key) {
        const member = (target as unknown as Record<string | symbol, unknown>)[key];
        if (typeof member !== 'function' || !WRITES.has(String(key))) return member;
        return (...args: unknown[]) => {
          writes.push([String(key), structuredClone(args)]);
          return (member as (...args: unknown[]) => unknown)(...args);
        };
      },
    });
    // the same side as `oramaSearch()` (no facts), over the recorder
    const backend = new PersistenceBackend({
      database: pgliteDatabase(Promise.resolve(db)),
      search: new PetshopSearchBackend(recorder, { engine: 'orama' }),
      today: () => TODAY,
      config: CONFIG,
    });
    try {
      await backend.ready();
      if (backend.demo.search()?.state !== 'ready') throw new Error(`the Orama build did not finish: ${JSON.stringify(backend.demo.search())}`);
    } finally {
      backend.close();
      await db.close();
    }
    const path = join(await runDir(), 'orama.build');
    await writeFile(path, serialize(writes));
    return path;
  });
}

// :: PostgreSQL (and Elasticsearch)

const urlOf = (base: string, database: string) => {
  const url = new URL(base);
  url.pathname = `/${database}`;
  return url.toString();
};

/** The template database (with `elastic`: seeded with the search side over the template indexes). */
function pgTemplate(pgUrl: string, esUrl: string | undefined): Promise<string> {
  return once(esUrl ? 'pg-template-es' : 'pg-template', async () => {
    const name = `petshop_tpl_${run.tag}${esUrl ? '_es' : ''}`;
    const admin = new pg.Pool({ connectionString: pgUrl, max: 1 });
    const pool = new pg.Pool({ connectionString: urlOf(pgUrl, name), max: 4 });
    const client = esUrl ? new EsClient({ node: esUrl }) : undefined;
    try {
      await admin.query(`CREATE DATABASE ${name}`);
      run.undo.set(name, async () => {
        const dropper = new pg.Pool({ connectionString: pgUrl, max: 1 });
        await dropper.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`).finally(() => dropper.end());
      });
      const prefix = esTemplatePrefix();
      if (client) run.undo.set(prefix, () => deleteIndicesOf(esUrl!, prefix));
      const template = new PersistenceBackend({
        database: nodeDatabase(new PgConnectionPool(pool)),
        today: () => TODAY,
        config: CONFIG,
        ...(client && { search: elasticSearch({ client, indexPrefix: prefix }) }),
      });
      await template.ready();
      template.close();
      if (client) {
        if (template.demo.search()?.state !== 'ready') throw new Error(`the Elasticsearch build did not finish: ${JSON.stringify(template.demo.search())}`);
        // a clone's source takes no writes
        await client.indices.putSettings({ index: ES_KEYS.map((key) => indexAlias(prefix, key)), settings: { 'index.blocks.write': true } });
      }
    } finally {
      await pool.end();
      await admin.end();
      await client?.close();
    }
    return name;
  });
}

const esTemplatePrefix = () => `petshop-tpl-${run.tag}-`;

async function deleteIndicesOf(esUrl: string, prefix: string): Promise<void> {
  const client = new EsClient({ node: esUrl });
  try {
    const names = Object.keys(await client.indices.get({ index: `${prefix}*`, features: ['aliases'] }));
    if (names.length > 0) await client.indices.delete({ index: names, ignore_unavailable: true });
  } finally {
    await client.close();
  }
}

// :: The setup of a project

/** What a project of the suite runs over: its backend and search side, and the databases' addresses. */
export interface ProjectNeeds {
  readonly backend: BackendKind;
  readonly search: SearchKind;
  readonly pgUrl: string | undefined;
  readonly esUrl: string | undefined;
}

/** Prepares what a project's stores copy (built once per run); the teardown removes it after the run's last project. */
export async function prepare(needs: ProjectNeeds): Promise<{ prepared: Prepared; teardown: () => Promise<void> }> {
  run.users++;
  const teardown = async () => {
    if (--run.users > 0) return;
    const undo = [...run.undo.values()];
    run.undo.clear();
    run.built.clear();
    await Promise.all(undo.map((step) => step().catch(() => undefined)));
    const dir = run.dir;
    run.dir = undefined;
    if (dir) await rm(await dir, { recursive: true, force: true });
  };
  try {
    const onPglite = needs.backend === 'pglite' || needs.backend === 'nest-pglite';
    const prepared: Prepared = onPglite
      ? {
          pgliteImage: await pgliteImage(),
          ...(needs.search === 'orama' && { oramaBuild: await oramaBuild() }),
        }
      : needs.pgUrl
        ? {
            pgTemplate: await pgTemplate(needs.pgUrl, needs.search === 'elastic' ? needs.esUrl : undefined),
            ...(needs.search === 'elastic' && needs.esUrl && { esTemplate: esTemplatePrefix() }),
          }
        : {};
    return { prepared, teardown };
  } catch (caught) {
    await teardown();
    throw caught;
  }
}
