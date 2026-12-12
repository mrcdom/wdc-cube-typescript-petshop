/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The indexes a repository reads outside its mapping (a delete guard, an aggregate's lookup): one per table and per
 * value function, built on first use and kept with the table (a `MemoryIndex` follows the table's writes).
 */
import type { MemoryIndex, MemoryTable } from 'wdc-persistence-memory';

const indexes = new WeakMap<object, Map<unknown, MemoryIndex<never, unknown, unknown>>>();

/** The index of `table` by `valueOf` (the same function gives the same index). */
export function tableIndex<R extends object, V>(table: MemoryTable<R, unknown>, valueOf: (row: R) => V | null | undefined): MemoryIndex<R, unknown, V> {
  let byFunction = indexes.get(table);
  if (!byFunction) indexes.set(table, (byFunction = new Map()));
  let index = byFunction.get(valueOf) as MemoryIndex<R, unknown, V> | undefined;
  if (!index)
    byFunction.set(valueOf, (index = table.index(valueOf) as unknown as MemoryIndex<R, unknown, V>) as unknown as MemoryIndex<never, unknown, unknown>);
  return index;
}
