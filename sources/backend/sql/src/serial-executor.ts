/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The repositories' executor with the queries of the same connection queued.
 *
 * Why: the core is backend-neutral and reads in parallel (`Promise.all` of reads: customer rows, session units,
 * reports...). Outside a transaction, each query takes its own connection from the pool and the parallelism is real.
 * Inside a transaction, however, they all use the transaction's connection, and a PostgreSQL connection runs only one
 * query at a time: `pg` used to queue on its own, but it warns (`DeprecationWarning`: "client.query() when the client
 * is already executing a query") and stops accepting it in pg 9. Queuing here gives the same result and the same time
 * (the connection was already sequential), without forcing the core to know whether it is in a transaction.
 *
 * The natural place would be the `wdc-framework-persistence` connection (`PgConnection.query`), which could serialize
 * its own queries; until it does, the pet shop serializes them here.
 */
import type { Connection, TransactionAwareConnectionProvider } from 'wdc-framework-persistence';
import type { SqlExecutor } from 'wdc-framework-sql';

/** The last work queued on each connection (the queue is the promise chain). */
const tails = new WeakMap<Connection, Promise<unknown>>();

/** Runs `work` on the connection after whatever is already in its queue. */
export function serialized<T>(connection: Connection, work: () => Promise<T>): Promise<T> {
  const previous = tails.get(connection);
  const run = previous ? previous.then(work, work) : work();
  const tail = run.catch(() => undefined);
  tails.set(connection, tail);
  // an emptied queue leaves the map (the pool connection goes back to another owner)
  void tail.then(() => {
    if (tails.get(connection) === tail) tails.delete(connection);
  });
  return run;
}

/** The executor over the connection provider: the current transaction's connection (or one from the pool), queued. */
export function serialExecutor(connections: TransactionAwareConnectionProvider): SqlExecutor {
  return {
    query: (text, params) => connections.withConnection((connection) => serialized(connection, () => connection.query(text, params))),
  };
}
