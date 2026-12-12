/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop API in the browser: the server's router and SQL repositories (`petshop-backend-persistence`) over the
 * browser database (PGlite, `browser-database.ts`), with the `wdc-persistence-pglite` transactions. The same host runs
 * in the service worker (served) and in the page (opened from the disk).
 *
 * The database opens on the first statement (the first request waits for it), and again if an opening failed. PGlite
 * is one session: each request is served as one flow (`pgliteDatabase`: `transactions.exclusive`), so requests the
 * views send at the same time take turns instead of joining each other's transactions.
 */
import type { PetshopApi, SecretSource } from 'petshop-backend-business';
import { createPersistenceApi, pgliteDatabase, type PersistenceBackend } from 'petshop-backend-persistence';
import { openBrowserDatabase, type BrowserDatabase, type BrowserDatabaseOptions } from './browser-database';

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

  const session = {
    query: async <R>(sql: string, params?: unknown[]) => (await database()).db.query<R>(sql, params),
  };
  const sql = pgliteDatabase(session);
  const api = createPersistenceApi({ database: sql, ...(options.secret && { secret: options.secret }) });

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
