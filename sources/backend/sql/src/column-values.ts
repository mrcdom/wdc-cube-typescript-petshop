/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The conversion between the field value and the column value, and the read expression of each column (and of each
 * list kept in a child table).
 */
import { inline, inlineText, sql, type Field } from 'wdc-framework-sql';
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
    case 'child':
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

/** A column read in the contract's text: dates and timestamps as `YYYY-MM-DD` and `YYYY-MM-DDTHH:MM`. */
function valueExpr(t: PetshopTable, spec: ColumnSpec): Field<unknown> {
  const column = t.cols[spec.column]!;
  if (spec.type === 'date') return sql`to_char(${column}, 'YYYY-MM-DD')`;
  if (spec.type === 'ts') return sql`to_char(${column}, 'YYYY-MM-DD"T"HH24:MI')`;
  return column;
}

/**
 * A list kept in a child table, read as a JSON array in position order (a correlated subquery over the parent key).
 * A scalar list gives its values; a list of objects, one object per item (with the language columns of the
 * translatable fields, when filled). A translatable scalar list gives the field's list (`attributes`, the non-empty
 * default values) or a language's (`attributes_pt`, `NULL` when that language has none).
 */
function childExpr(t: PetshopTable, spec: ColumnSpec): Field<unknown> {
  const child = spec.child!;
  const { list } = child;
  const c = child.as(`${t.qualifier}_${spec.field}`);
  const pos = c.cols['pos']!;
  const from = sql`FROM ${c} WHERE ${c.cols[child.parentColumn]!} = ${t.cols['id']!}`;
  if (list.value) {
    const value = child.specs.find((s) => s.field === (spec.suffix ? `${list.value}_${spec.suffix}` : list.value))!;
    const column = valueExpr(c, value);
    if (spec.suffix) return sql`(SELECT jsonb_agg(${column} ORDER BY ${pos}) FILTER (WHERE ${column} IS NOT NULL) ${from})`;
    if (list.translatable) return sql`(SELECT coalesce(jsonb_agg(${column} ORDER BY ${pos}) FILTER (WHERE ${column} IS NOT NULL), '[]'::jsonb) ${from})`;
    return sql`(SELECT coalesce(jsonb_agg(${column} ORDER BY ${pos}), '[]'::jsonb) ${from})`;
  }
  const pairs = child.specs.flatMap((s) => [inlineText(s.field), valueExpr(c, s)]);
  const args = pairs.map((p, i) => (i === 0 ? p : sql`, ${p}`));
  const object = sql`jsonb_build_object(${args.length ? args.reduce((a, b) => sql`${a}${b}`) : inline('')})`;
  const item = list.translatable ? sql`jsonb_strip_nulls(${object})` : object;
  return sql`(SELECT coalesce(jsonb_agg(${item} ORDER BY ${pos}), '[]'::jsonb) ${from})`;
}

/** The read expression of a record field: the column (dates and timestamps in the contract's text) or the child list. */
export function readExpr(t: PetshopTable, spec: ColumnSpec): Field<unknown> {
  return spec.child ? childExpr(t, spec) : valueExpr(t, spec);
}
