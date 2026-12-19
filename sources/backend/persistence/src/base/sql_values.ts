/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The repositories' value helpers (the Java `BaseRepositoryImpl`'s), offered as `SqlRepositoryBase`'s statics:
 * `decimal`, `requireKey`, `hasAnyCriterion`, `projectionFrom`, the text of the date columns (`isoDate`, `isoMinute`)
 * and the counts of `CountEachRepository.countEach` over SQL (`countsOfCases`).
 */
import { InvalidRequestException, ProjectionValues, type Criteria } from 'wdc-persistence-domain';
import { sql, type Field } from 'wdc-persistence-sql';

const PV = ProjectionValues.INSTANCE;

/** A number for a column: refuses NaN and the infinities (no column holds them). */
export function decimal(value: number | null | undefined): number | null {
  if (value == null) return null;
  if (!Number.isFinite(value)) throw new InvalidRequestException(`a number must be finite: ${value}`);
  return value;
}

/** The key of an operation that needs one: its absence is the caller's mistake. */
export function requireKey<V>(key: V | null | undefined, what: string): V {
  if (key == null) throw new InvalidRequestException(`${what} without the key`);
  return key;
}

/** Whether the criteria filter on anything (a field set or an `anyOf` group): a `delete` refuses criteria that don't. */
export function hasAnyCriterion(criteria: Criteria | null | undefined): boolean {
  return criteria != null && (criteria.criterions().some((c) => c.isSet()) || criteria.anyOf().length > 0);
}

/** The projection of a fetch: the criteria's, with the key always in it (the caller's object is not changed). */
export function projectionFrom<B extends { id?: unknown }>(projection: B | null | undefined, fallback: () => B, key: unknown = PV.i64): B {
  return projection ? { ...projection, id: projection.id ?? key } : fallback();
}

/** A `date` column read as `YYYY-MM-DD`. */
export function isoDate(column: Field<unknown>): Field<string> {
  return sql<string>`to_char(${column}, 'YYYY-MM-DD')`;
}

/** A `timestamp(0)` column read as `YYYY-MM-DDTHH:MM`. */
export function isoMinute(column: Field<unknown>): Field<string> {
  return sql<string>`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI')`;
}

/**
 * The counts of `CountEachRepository.countEach` over SQL: one count of each case (`count`, the criteria and the
 * case together), side by side.
 */
export async function countsOfCases<C, K extends string>(cases: { readonly [P in K]: C }, count: (which: C) => Promise<number>): Promise<Record<K, number>> {
  const keys = Object.keys(cases) as K[];
  const counts = await Promise.all(keys.map((key) => count(cases[key])));
  return Object.fromEntries(keys.map((key, i) => [key, counts[i]!])) as Record<K, number>;
}
