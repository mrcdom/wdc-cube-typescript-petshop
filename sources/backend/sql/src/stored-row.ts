/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stored row of `SqlRepository`: the conversion of the read row, the key condition and the field check before
 * writing.
 */
import { InvalidRequestException } from 'wdc-framework-domain';
import { CriterionTranslator, type Condition, type SqlRow } from 'wdc-framework-sql';
import { fromColumn } from './column-values';
import type { PetshopTable, TableMapping } from './tables';

/** A stored row: the record with the translation columns (null ones, and null optionals, absent). */
export type Stored = Record<string, unknown>;

/** The read row → the stored record. */
export function storedOf(map: TableMapping, row: SqlRow): Stored {
  const out: Stored = {};
  for (const spec of map.specs) {
    const value = fromColumn(spec, row[spec.column]);
    if (value === null && spec.optional) continue;
    out[spec.field] = value;
  }
  return out;
}

/** The key condition of a record (or of the interface key). */
export function keyCondition(name: string, map: TableMapping, t: PetshopTable, source: Record<string, unknown>): Condition {
  const parts: Condition[] = [];
  for (const key of map.keys) {
    const value = source[key.field];
    if (value === undefined || value === null) throw new InvalidRequestException(`${name}: missing the key (${key.field})`);
    parts.push(t.cols[key.column]!.eq(value));
  }
  return CriterionTranslator.and(parts);
}

/** Checks that every record field has a column. */
export function checkColumns(name: string, map: TableMapping, record: Record<string, unknown>): void {
  for (const field of Object.keys(record)) {
    if (!map.fields.has(field) && record[field] !== undefined) {
      throw new InvalidRequestException(`${name}: field without a column: ${field}`);
    }
  }
}
