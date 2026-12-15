/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The SQL backend's database over one PGlite session (the browser: the service worker or the page; and the tests that
 * run the browser's composition), with the `wdc-persistence-pglite` transactions.
 *
 * PGlite is one session and the browser has no `AsyncLocalStorage`: the transaction service keeps one flow at a time.
 * A request reads, awaits and writes; served on its own, another request could start in one of its gaps and see, or
 * join, its transaction. So each request is one flow: `serve` runs it inside `transactions.exclusive(...)`.
 */
import { PgliteTransactionService, type PendingDatabase, type PgliteSession } from 'wdc-persistence-pglite';
import type { SqlDatabase } from './sql_database';

/** The database over a PGlite session (`PGlite`, or anything with its `query(sql, params)`), or one opened later. */
export function pgliteDatabase(session: PgliteSession | PendingDatabase<PgliteSession>): SqlDatabase {
  const transactions = new PgliteTransactionService(session);
  return {
    transactions,
    executor: transactions.executor,
    serve: (work) => transactions.exclusive(work),
  };
}
