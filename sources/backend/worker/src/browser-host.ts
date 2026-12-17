/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop API in the browser: the server's router and SQL repositories (`petshop-backend-persistence`) over the
 * browser database (PGlite, `browser-database.ts`), with the `wdc-persistence-pglite` transactions, and the search
 * side over Orama in memory (`petshop-backend-search`). The same host runs in the service worker (served) and in the
 * page (opened from the disk).
 *
 * The database opens on the first statement (the first request waits for it), and again if an opening failed. PGlite
 * is one session: each request is served as one flow (`pgliteDatabase`: `transactions.exclusive`), so requests the
 * views send at the same time take turns instead of joining each other's transactions.
 *
 * The search indexes live in memory: they are built from PGlite each time the host starts (a page opened, the worker
 * started again by the browser), **in the background** (`searchInBackground`): the first screen does not wait for
 * them; until they are built the lists, the panels, the dashboard and the reports answer over SQL — the same answers
 * — and the writes made meanwhile are indexed at the end. The host logs each build: every index's documents and time,
 * and the page's heap where the browser tells it. The index holds the products, the customers and the pets; the
 * dashboard and the reports stay on SQL (`BROWSER_FACTS`).
 */
import type { SearchStatus } from 'petshop-backend-domain';
import type { PetshopApi, SecretSource } from 'petshop-backend-business';
import { createPersistenceApi, pgliteDatabase, type PersistenceBackend } from 'petshop-backend-persistence';
import { oramaSearch } from 'petshop-backend-search';
import { openBrowserDatabase, type BrowserDatabase, type BrowserDatabaseOptions } from './browser-database';

/**
 * Whether the browser's index holds the facts (the sales and the visits), for the dashboard and the reports. Measured
 * in Chrome (docs/search.md): the three lists' indexes take about 100 MB of the worker's heap and 1.7 s to build; the
 * facts add about 210 MB and 4 s — past the browser's budget (the search side well under 150 MB) — so the analytics
 * stay on SQL (PGlite) in the browser. `oramaSearch({ facts: true })` answers them the same (the analytics' oracle).
 */
export const BROWSER_FACTS = false;

/** The API in the browser and its database. */
export interface BrowserHost {
  readonly api: PetshopApi & { backend: PersistenceBackend };
  /** The database, opening it if needed. */
  database(): Promise<BrowserDatabase>;
  /** Closes the database for good (another tab takes it over): the API answers no more. */
  close(): Promise<void>;
}

/** Options of the host: the database's, and the secret of what the server signs. */
export interface BrowserHostOptions extends BrowserDatabaseOptions {
  readonly secret?: SecretSource;
  /** Whether the index holds the sales and the visits (`BROWSER_FACTS` by default: no). */
  readonly facts?: boolean;
}

/** The page's heap in MB, where the browser tells it (Chrome's `performance.memory`; not in a worker). */
function heapMb(): number | undefined {
  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
  return memory && Math.round(memory.usedJSHeapSize / 1_048_576);
}

/** Logs a build of the search side. */
function logBuild(status: SearchStatus): void {
  if (status.state === 'failed') return; // the backend logged the failure
  const indexes = status.indexes.map(({ index, documents, ms }) => `${index} ${documents} in ${ms} ms`).join(', ');
  const heap = heapMb();
  console.info(
    `[pet shop] search index (${status.engine}${status.facts ? ', with the facts' : ''}) ready in ${status.ms} ms: ${indexes}` +
      (heap === undefined ? '' : `; page heap ${heap} MB`),
  );
}

/** Creates the host; nothing opens until the first request (or `database()`). */
export function createBrowserHost(options: BrowserHostOptions): BrowserHost {
  let opening: Promise<BrowserDatabase> | undefined;
  let closed = false;

  const database = (): Promise<BrowserDatabase> => {
    if (closed) return Promise.reject(new Error('The pet shop database was closed: another tab took it over.'));
    opening ??= openBrowserDatabase(options).then(
      (opened) => {
        const { total, artifacts, image, open } = opened.ms;
        console.info(`[pet shop] database ${opened.opened} in ${total} ms (PGlite files ${artifacts} ms, image ${image} ms, opening ${open} ms)`);
        return opened;
      },
      (caught: unknown) => {
        opening = undefined;
        throw caught;
      },
    );
    return opening;
  };

  const sql = pgliteDatabase(async () => (await database()).db);
  const api = createPersistenceApi({
    database: sql,
    search: oramaSearch({ facts: options.facts ?? BROWSER_FACTS }),
    searchInBackground: true,
    onSearchBuilt: logBuild,
    ...(options.secret && { secret: options.secret }),
  });

  return {
    api,
    database,
    async close() {
      closed = true;
      // after the request being served (and the ones already waiting): none is cut halfway
      await sql.serve(async () => {
        const open = await opening?.catch(() => undefined);
        opening = undefined;
        await open?.db.close();
      });
    },
  };
}
