/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What a read written apart from its repository (a subject's aggregates: `sale_aggregates.ts`) takes from it
 * (`SqlRepositoryBase.reading`): the request's executor, a query context with its ambient values (for a statement
 * built by hand) and the options of a mapping's query.
 */
import type { QueryContext, QueryOptions, SqlExecutor } from 'wdc-persistence-sql';

/** A repository's means of reading, in its request. */
export interface SqlReading {
  /** The current transaction's connection (or one from the pool, outside a transaction). */
  readonly executor: SqlExecutor;
  /** A query context with the request's ambient values, for the conditions of a statement built by hand. */
  readonly ctx: QueryContext;
  /** The options of a mapping's query of the request: its ambient values and the executor. */
  readonly options: QueryOptions;
}
