/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The cascade over owned child tables (phones, weights...): a child table holds the parent key and the position
 * (`pos`, from 1) plus the item's columns. `insertChildren` (one multi-row insert), `replaceChildren` and
 * `deleteChildrenWhere`, run through the repository's write (`SqlRepositoryBase.execute`).
 */
import { deleteFrom, insertInto, type Column, type ColumnSetter, type Select, type Statement, type Table } from 'wdc-persistence-sql';

/** A child table: the parent key and the position (`pos`, from 1) plus the item's columns. */
export interface ChildTable extends Table {
  readonly POS: Column<number>;
}

/** Runs a write; how many rows it touched. */
export type Execute = (statement: Statement) => Promise<number>;

/**
 * Inserts the rows of an owned list in one statement: one per item, with the parent key and the position (from 1);
 * `set` writes the item's columns.
 */
export async function insertChildren<T extends ChildTable, I>(
  execute: Execute,
  table: T,
  parentColumn: (t: T) => Column<unknown>,
  parentKey: unknown,
  items: readonly I[] | null | undefined,
  set: (row: ColumnSetter, t: T, item: I) => void,
): Promise<void> {
  if (!items?.length) return;
  await execute(
    insertInto(table).values(items, (row, item, i) => {
      row.set(parentColumn(table), parentKey).set(table.POS, i + 1);
      set(row, table, item);
    }),
  );
}

/** Rewrites an owned list: deletes the parent's rows and inserts the items again. */
export async function replaceChildren<T extends ChildTable, I>(
  execute: Execute,
  table: T,
  parentColumn: (t: T) => Column<unknown>,
  parentKey: unknown,
  items: readonly I[] | null | undefined,
  set: (row: ColumnSetter, t: T, item: I) => void,
): Promise<void> {
  await execute(deleteFrom(table).where(parentColumn(table).eq(parentKey)));
  await insertChildren(execute, table, parentColumn, parentKey, items, set);
}

/** Deletes the rows of an owned list whose parents match (`parentKeys`: the select of the parents' keys). */
export function deleteChildrenWhere<T extends ChildTable>(
  execute: Execute,
  table: T,
  parentColumn: (t: T) => Column<unknown>,
  parentKeys: Select,
): Promise<number> {
  return execute(deleteFrom(table).where(parentColumn(table).in(parentKeys)));
}
