/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The browser database: a PGlite kept in IndexedDB (`idb://petshop-v<seed version>`), created at the first opening
 * from the ready database the build ships (the image: migrated and seeded at build time, `buildPgliteImage`), and
 * resumed afterwards. The browser never generates nor loads the seed on its own (only when the demo is restored).
 *
 * - **Another seed version** (a new build): the name changes with the version, so the old database is not resumed; it
 *   is erased and the new image takes its place — the rule the SQL backend has (a seed of another version is
 *   reloaded). A build with the same seed version resumes the database, and its migrations bring the schema up to
 *   date.
 * - **Created whole**: the name is marked in `BrowserMeta` only after the image is copied and written to IndexedDB;
 *   an opening interrupted halfway starts over.
 * - **Without IndexedDB** (a browser that blocks it for files opened from the disk): in memory, from the image, at
 *   each opening.
 *
 * PGlite's own files (the WebAssembly modules, the file system bundle and the `pg_trgm` extension's bundle, which the
 * schema's trigram indexes need) come from the caller: the service worker fetches them from the site, the disk build
 * carries them inside its script.
 */
import { PGlite } from '@electric-sql/pglite';
import { SEED_VERSION } from 'petshop-backend-seed';
import type { BrowserMeta } from './browser-meta';

/** PGlite's files, ready. */
export interface PgliteArtifacts {
  readonly pgliteWasmModule: WebAssembly.Module;
  readonly initdbWasmModule: WebAssembly.Module;
  readonly fsBundle: Blob;
  /** The `pg_trgm` extension's bundle (gzip): its address on the site, or a `data:` address in the disk build. */
  readonly trigram: URL;
}

/** The `PGlite.create` options of the files: the extension by its bundle's address. */
function optionsOf({ trigram, ...files }: PgliteArtifacts) {
  return { ...files, extensions: { pg_trgm: trigram } };
}

/** How to open the browser database. */
export interface BrowserDatabaseOptions {
  /** Where the database is marked as created; `undefined`: no IndexedDB, the database lives in memory. */
  readonly meta: BrowserMeta | undefined;
  /** The ready database (`dumpDataDir`, gzip): read only when the database is created. */
  readonly image: () => Promise<Blob>;
  /** PGlite's files. */
  readonly artifacts: () => Promise<PgliteArtifacts>;
}

/** The opened database and how it opened. */
export interface BrowserDatabase {
  readonly db: PGlite;
  /** `resumed`: the one kept in IndexedDB; `created`: copied from the image into IndexedDB; `memory`: from the image, not kept. */
  readonly opened: 'resumed' | 'created' | 'memory';
  /** Time to open (ms): PGlite's files, the image (when read), and the database. */
  readonly ms: { artifacts: number; image: number; open: number; total: number };
}

/** The database's name: a new one for each seed version. */
export const DATABASE_NAME = `petshop-v${SEED_VERSION}`;
/** The IndexedDB database where PGlite keeps an `idb://<name>` database. */
const IDB_PREFIX = '/pglite/';
/** The names of the pet shop's databases, of any seed version. */
const OURS = `${IDB_PREFIX}petshop-v`;

function deleted(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.deleteDatabase(name);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    // another context still holds it open: it goes away when that one closes
    request.onblocked = () => resolve();
  });
}

/** Erases the pet shop's databases kept in IndexedDB (of every seed version). */
async function dropDatabases(): Promise<void> {
  const names = new Set([`${IDB_PREFIX}${DATABASE_NAME}`]);
  const listed = await indexedDB.databases?.().catch(() => []);
  for (const { name } of listed ?? []) if (name?.startsWith(OURS)) names.add(name);
  await Promise.all([...names].map(deleted));
}

/** Opens the browser database (see the file's comment). */
export async function openBrowserDatabase(options: BrowserDatabaseOptions): Promise<BrowserDatabase> {
  const started = performance.now();
  const since = (from: number) => Math.round(performance.now() - from);
  const artifacts = optionsOf(await options.artifacts());
  const artifactsMs = since(started);
  const result = (db: PGlite, opened: BrowserDatabase['opened'], image: number, open: number): BrowserDatabase => ({
    db,
    opened,
    ms: { artifacts: artifactsMs, image, open, total: since(started) },
  });

  if (!options.meta) {
    const loading = performance.now();
    const image = await options.image();
    const imageMs = since(loading);
    const opening = performance.now();
    const db = await PGlite.create({ ...artifacts, loadDataDir: image });
    return result(db, 'memory', imageMs, since(opening));
  }

  if ((await options.meta.database()) === DATABASE_NAME) {
    const opening = performance.now();
    try {
      const db = await PGlite.create(`idb://${DATABASE_NAME}`, artifacts);
      return result(db, 'resumed', 0, since(opening));
    } catch (caught) {
      console.warn('[pet shop] the kept database did not open; it is created again.', caught);
    }
  }

  // first opening, another seed version, or a creation interrupted halfway
  await options.meta.setDatabase(undefined);
  await dropDatabases();
  const loading = performance.now();
  const image = await options.image();
  const imageMs = since(loading);
  const opening = performance.now();
  const db = await PGlite.create(`idb://${DATABASE_NAME}`, { ...artifacts, loadDataDir: image });
  await db.syncToFs();
  await options.meta.setDatabase(DATABASE_NAME);
  return result(db, 'created', imageMs, since(opening));
}
