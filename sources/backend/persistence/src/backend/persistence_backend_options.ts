/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The options of the SQL backend (`PersistenceBackend`): its database, today's date, the demo's initial configuration
 * and the search side with its build, retries and outbox.
 */
import type { DemoConfig, SearchBackend, SearchStatus } from 'petshop-backend-domain';
import type { SqlDatabase } from '../database/sql_database';

/** Options of the SQL backend. */
export interface PersistenceBackendOptions {
  /** The database: `nodeDatabase(pool)` (petshop-backend-persistence/node) or `pgliteDatabase(session)`. */
  database: SqlDatabase;
  /** Today's date (`YYYY-MM-DD`) for the seed anchor; default: the local clock. */
  today?: () => string;
  /** Initial demo configuration (the one stored in the database wins). */
  config?: Partial<DemoConfig>;
  /**
   * The search side (petshop-backend-search): an index beside SQL that answers the lists of products, customers and
   * pets, kept in step with the writes. Absent: everything over SQL.
   */
  search?: SearchBackend;
  /**
   * Whether the search side is built after the start, in the background (the browser): see `persistence_backend.ts`.
   * Default: the start waits for it (the server, the tests).
   */
  searchInBackground?: boolean;
  /** Called at the end of each build of the search side (ready or failed): the browser host logs its times. */
  onSearchBuilt?: (status: SearchStatus) => void;
  /**
   * The retries of the search side — of a build that failed, and of the outbox's rows whose indexing failed: the first
   * after `firstMs`, each next one twice as late, up to `maxMs`. Default: 1 s and 60 s.
   */
  searchRetry?: { readonly firstMs?: number; readonly maxMs?: number };
  /**
   * The outbox's drains: how many rows one claims and indexes at a time (`step`, 5 000), how long a claim holds them
   * (`leaseMs`, 60 s: a process that stopped mid-drain leaves them to the others after it), and how often the sweeper
   * drains the rows due of any process (`sweepMs`: 5 s on the server; 0, none — the default in the browser, where one
   * page holds the database). With a sweeper, a failure's retries are the sweepers', of any process; without, a timer
   * of this one's. How long a commit waits for its own drain (`waitMs`, 500 ms): past it the request answers and the
   * side is `degraded` (the repos read SQL, so the person still reads the write) until the drain ends.
   */
  searchOutbox?: { readonly step?: number; readonly leaseMs?: number; readonly sweepMs?: number; readonly waitMs?: number };
}
