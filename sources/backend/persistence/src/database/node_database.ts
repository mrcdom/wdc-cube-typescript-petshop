/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The SQL backend's database over a connection pool on Node (`wdc-persistence-node`): `TransactionServiceImpl`, which
 * ties each transaction to its asynchronous flow (`AsyncLocalStorage`), and the current transaction's connection (or
 * one from the pool, outside it) with each connection's queries queued (`serial-executor.ts`). Requests do not take
 * turns: each one has its own flow. Exported from `petshop-backend-persistence/node` only, so the browser builds never
 * reach Node's modules.
 */
import { TransactionAwareConnectionProvider, TransactionServiceImpl, type ConnectionPoolSource } from 'wdc-persistence-node';
import { serialExecutor } from '../serial-executor';
import type { SqlDatabase } from './sql_database';

/** The database over a connection pool (a `PgConnectionPool` over a `pg.Pool`; in the tests, a pool over PGlite). */
export function nodeDatabase(pool: ConnectionPoolSource): SqlDatabase {
  return {
    transactions: new TransactionServiceImpl(pool),
    executor: serialExecutor(new TransactionAwareConnectionProvider(pool)),
    serve: (work) => work(),
  };
}
