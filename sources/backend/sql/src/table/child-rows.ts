/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Writing the rows of a child table in bulk: one `INSERT ... SELECT` with the rows in a single JSON parameter
 * (`jsonb_to_recordset`). Used by the seed load and by the generic repository when it rewrites a record's lists.
 */
import type { ChildRow } from 'petshop-backend-domain';
import { quoteName, type SqlExecutor } from 'wdc-framework-sql';
import { SQL_TYPE, type ChildMapping, type ColumnSpec } from './column-spec';

/** The columns of a child table: the parent key, the position and the item's. */
export function childColumns(child: ChildMapping): ColumnSpec[] {
  return [{ field: child.list.parent, column: child.parentColumn, type: 'ref' }, { field: 'pos', column: 'pos', type: 'int' }, ...child.specs];
}

/** The text of the bulk insert into a table: `INSERT INTO t (cols) SELECT cols FROM jsonb_to_recordset($1) ...`. */
export function bulkInsertText(table: string, specs: readonly ColumnSpec[]): string {
  const columns = specs.map((s) => quoteName(s.column)).join(', ');
  const definition = specs.map((s) => `${quoteName(s.column)} ${SQL_TYPE[s.type]}`).join(', ');
  return `INSERT INTO ${quoteName(table)} (${columns}) SELECT ${columns} FROM jsonb_to_recordset($1::jsonb) AS x(${definition})`;
}

/** The rows as the bulk insert reads them: the column names, `null` for the absent fields. */
export function bulkRows(specs: readonly ColumnSpec[], rows: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const spec of specs) out[spec.column] = row[spec.field] ?? null;
    return out;
  });
}

/** Inserts child rows (nothing when there are none). */
export async function insertChildRows(executor: SqlExecutor, child: ChildMapping, rows: readonly ChildRow[]): Promise<void> {
  if (rows.length === 0) return;
  const specs = childColumns(child);
  await executor.query(bulkInsertText(child.list.table, specs), [JSON.stringify(bulkRows(specs, rows))]);
}
