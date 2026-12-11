/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A conversão entre o valor do campo e o da coluna, e a expressão lida de cada coluna.
 */
import { sql, type Field } from 'wdc-framework-sql';
import type { ColumnSpec, PetshopTable } from './tables';

/** O valor de uma coluna lida → o do campo. */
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

/** O valor de um campo → o parâmetro da coluna. */
export function toColumn(spec: ColumnSpec, value: unknown): unknown {
  if (value === undefined || value === null) return null;
  return spec.type === 'json' ? JSON.stringify(value) : value;
}

/** A expressão lida de uma coluna: datas e instantes voltam no texto do contrato. */
export function readExpr(t: PetshopTable, spec: ColumnSpec): Field<unknown> {
  const column = t.cols[spec.column]!;
  if (spec.type === 'date') return sql`to_char(${column}, 'YYYY-MM-DD')`;
  if (spec.type === 'ts') return sql`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI')`;
  return column;
}
