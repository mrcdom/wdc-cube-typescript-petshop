/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The database the SQL backend runs on: its transactions, the executor the repositories run their statements on, and
 * how a request is served. Two kinds: a connection pool on Node (`node_database.ts`, PostgreSQL or a pool over
 * PGlite; requests run side by side, each in its own asynchronous flow) and a single PGlite session in the browser
 * (`pglite_database.ts`; one request at a time).
 */
import type { TransactionService } from 'wdc-persistence-domain';
import type { SqlExecutor } from 'wdc-persistence-sql';

/** The database of the SQL backend. */
export interface SqlDatabase {
  /** The transactions (the server opens one per request that writes). */
  readonly transactions: TransactionService;
  /** Runs the repositories' statements: in the current transaction, or on their own. Not guarded yet (the backend wraps it). */
  readonly executor: SqlExecutor;
  /** Serves one request: directly where each request has its own flow; one at a time on a single session. */
  serve<T>(work: () => Promise<T>): Promise<T>;
}
