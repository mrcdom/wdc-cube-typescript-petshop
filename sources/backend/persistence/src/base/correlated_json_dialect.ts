/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * PostgreSQL's JSON with the to-one relations read as correlated subqueries instead of lateral joins: the dialect of
 * the pet shop's mappings (`setDialect`), except where a list gains from the joins (the products).
 *
 * Why: the framework reads a relation projected beyond its key through `LEFT JOIN LATERAL`, which PostgreSQL pulls up
 * into an ordinary join. For a long list with relations at its root that is cheaper (`/products`: 74 → 58 ms on
 * PostgreSQL); but a relation inside a collection becomes a hash join in the collection's correlated subquery, run
 * once per parent row (`/visits` for a week: 11 → 20 ms; a month on PGlite: 38 → 101 ms), and a one-row read pays the
 * planning of the joins (`/visits/1`, `/sales/1`, `/customers/1/history`). See docs/plan-repositories.md, phase 4.
 */
import { PostgresJsonDialect, type JsonDialect } from 'wdc-persistence-sql';

const PG = PostgresJsonDialect.INSTANCE;

export const CORRELATED_JSON_DIALECT: JsonDialect = {
  jsonObject: (entries, options) => PG.jsonObject(entries, options),
  jsonValue: (field, type) => PG.jsonValue(field, type),
  jsonText: (json) => PG.jsonText(json),
  jsonArrayAgg: (element, order) => PG.jsonArrayAgg(element, order),
  supportsOrderedAggregation: () => PG.supportsOrderedAggregation(),
  supportsCorrelatedDerivedTable: () => PG.supportsCorrelatedDerivedTable(),
  supportsLateralJoin: () => false,
};
