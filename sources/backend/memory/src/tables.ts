/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The in-memory tables (one `MemoryTable` per collection, with the translation columns, under the
 * `MemoryTransactionService`) and the queries of each one (`MemoryQueryBuilder`): the mapping of the core's criteria
 * (`XxxCriteria`) to the columns. Translatable text is compared in the query's language, so there is one set of
 * queries per language (built the first time).
 */
import { COLLECTION_NAMES, keyOf, localizedValue, type CollectionName, type Collections, type Key, type Locale } from 'petshop-backend-domain';
import { MemoryQueryBuilder, type MemoryQuery, type MemoryTable, type MemoryTransactionService } from 'wdc-framework-memory';
import { MAPPINGS } from './queries';
import type { QueryMapping } from './queries/query-mapping';

/** The tables, per collection. */
export type Tables = { [N in CollectionName]: MemoryTable<Collections[N], Key> };

/** Creates the (empty) tables under the transaction service. */
export function createTables(tx: MemoryTransactionService): Tables {
  const tables = {} as Record<CollectionName, MemoryTable<object, Key>>;
  for (const name of COLLECTION_NAMES) tables[name] = tx.table<object, Key>(name, (row) => keyOf(name, row as never));
  return tables as unknown as Tables;
}

/** The queries, per collection; the bean is the row itself (the projection is the whole entity, see `repository.ts`). */
export type Queries = { [N in CollectionName]: MemoryQuery<Collections[N], Collections[N]> };

/** Builds the tables' queries in a language. No declared ordering: the order is the table's (insertion order). */
export function buildQueries(tables: Tables, locale: Locale): Queries {
  const t = (field: string) => (row: object) => localizedValue(row, field, locale) as string;
  const queries = {} as Record<CollectionName, unknown>;
  for (const name of COLLECTION_NAMES) {
    const map = (MAPPINGS[name] as QueryMapping<typeof name>)(t, tables);
    queries[name] = map(new MemoryQueryBuilder<Collections[typeof name], Collections[typeof name]>().setTable(tables[name])).build();
  }
  return queries as Queries;
}
