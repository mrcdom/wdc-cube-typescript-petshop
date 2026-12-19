/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Writing the rows of a table in bulk: one `INSERT ... SELECT` from an `unnest` of one array per column (the
 * framework's `unnestTable`), each column cast to its SQL type. Used by the seed load.
 */
import { insertInto, select, unnestTable, type Insert } from 'wdc-persistence-sql';
import { SQL_TYPE, type ChildMapping, type ColumnSpec } from './column-spec';
import { LoadTable } from './load-table';

/** The columns of a child table: the parent key, the position and the item's. */
export function childColumns(child: ChildMapping): ColumnSpec[] {
  return [{ field: child.list.parent, column: child.parentColumn, type: 'ref' }, { field: 'pos', column: 'pos', type: 'int' }, ...child.specs];
}

/** A row's value of a column: `null` for an absent field, the derived columns computed, a JSON value as its text. */
function valueOf(spec: ColumnSpec, row: Readonly<Record<string, unknown>>): unknown {
  const value = (spec.derive ? spec.derive(row) : row[spec.field]) ?? null;
  return value !== null && (spec.type === 'json' || spec.type === 'child') ? JSON.stringify(value) : value;
}

/**
 * The bulk insert of rows into a table: `INSERT INTO t (cols) SELECT x.cols FROM unnest($1::bigint[], $2::text[], ...)
 * AS x(cols)` — one parameter per column, whatever the number of rows.
 */
export function bulkInsert(table: string, specs: readonly ColumnSpec[], rows: readonly Readonly<Record<string, unknown>>[]): Insert {
  const t = new LoadTable(table, specs);
  const x = unnestTable(
    'x',
    Object.fromEntries(specs.map((spec) => [spec.column, SQL_TYPE[spec.type]])),
    rows.map((row) => specs.map((spec) => valueOf(spec, row))),
  );
  return insertInto(t, t.columns).select(select(...specs.map((spec) => x.field(spec.column))).from(x));
}
