/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The conversion between the field value and the column value, and the read expression of each column.
 */
import { sql, type Field } from 'wdc-framework-sql';
import type { ColumnSpec, PetshopTable } from './tables';

/** The value of a read column → the field's. */
export function fromColumn(spec: ColumnSpec, value: unknown): unknown {
  if (value === null || value === undefined) return null;
  switch (spec.type) {
    case 'id':
    case 'ref':
    case 'int':
    case 'float':
      return Number(value);
    case 'json':
      return typeof value === 'string' ? JSON.parse(value) : value;
    default:
      return value;
  }
}

/** A field's value → the column parameter. */
export function toColumn(spec: ColumnSpec, value: unknown): unknown {
  if (value === undefined || value === null) return null;
  return spec.type === 'json' ? JSON.stringify(value) : value;
}

/** The read expression of a column: dates and timestamps come back in the contract's text. */
export function readExpr(t: PetshopTable, spec: ColumnSpec): Field<unknown> {
  const column = t.cols[spec.column]!;
  if (spec.type === 'date') return sql`to_char(${column}, 'YYYY-MM-DD')`;
  if (spec.type === 'ts') return sql`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI')`;
  return column;
}
