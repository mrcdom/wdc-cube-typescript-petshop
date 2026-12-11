/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subjects not converted yet. The queries of the generic repository (`MemoryQueryBuilder`): the mapping of
 * the core's criteria (`XxxCriteria`) to the fields of the records with their lists (`AssembledSource`).
 * Translatable text is compared in the query's language, so there is one set of queries per language (built the
 * first time).
 */
import { localizedValue, type Collections, type Locale } from 'petshop-backend-domain';
import { MemoryQueryBuilder, type MemoryQuery } from 'wdc-framework-memory';
import { AssembledSource } from '../assembled-source';
import type { MemoryDb } from '../tables';
import { MAPPINGS, type BridgedName } from './index';
import type { QueryMapping } from './query-mapping';

/** The records with their lists, per collection. */
export type Sources = { [N in BridgedName]: AssembledSource<N> };

/** The sources of a database. */
export function buildSources(db: MemoryDb): Sources {
  const sources = {} as Record<BridgedName, unknown>;
  for (const name of Object.keys(MAPPINGS) as BridgedName[]) sources[name] = new AssembledSource(db, name);
  return sources as Sources;
}

/** The queries, per collection; the bean is the record itself (the projection is the whole entity, see `repository.ts`). */
export type Queries = { [N in BridgedName]: MemoryQuery<Collections[N], Collections[N]> };

/** Builds the queries in a language. No declared ordering: the order is the table's (insertion order). */
export function buildQueries(db: MemoryDb, sources: Sources, locale: Locale): Queries {
  const t = (field: string) => (row: object) => localizedValue(row, field, locale) as string;
  const queries = {} as Record<BridgedName, unknown>;
  for (const name of Object.keys(MAPPINGS) as BridgedName[]) {
    const map = (MAPPINGS[name] as QueryMapping<typeof name>)(t, db.tables);
    queries[name] = map(new MemoryQueryBuilder<Collections[typeof name], Collections[typeof name]>().setTable(sources[name])).build();
  }
  return queries as Queries;
}
