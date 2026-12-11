/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Row reuse by identity (rule 16): the view binds to the scope's OBJECT; a list
 * that creates new rows on every load makes the view redo all of them, and the screen flickers. Each screen passes the
 * row constructor, which rewrites ALL the fields of the reused row.
 */

/** For each item, the row with the SAME identity already in the scope (or none), given to the constructor. */
export function reuseRows<Row extends { identity?: unknown }, Item>(
  current: readonly Row[] | undefined,
  items: readonly Item[],
  keyOf: (item: Item) => unknown,
  build: (item: Item, reuse: Row | undefined) => Row,
): Row[] {
  const before = new Map<string, Row>();
  for (const row of current ?? []) before.set(String(row.identity), row);
  return items.map((item) => build(item, before.get(String(keyOf(item)))));
}
