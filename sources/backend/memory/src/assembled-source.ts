/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * TEMPORARY: subject not converted yet. The records of a collection as the generic repository (`repository.ts`) sees
 * them: the stored row with its lists gathered back from the child tables (`listOf`). Built once and kept while
 * neither the collection's table nor its child tables change (their versions), so a read does not rebuild them.
 */
import { CHILD_LISTS, childRowsOf, listOf, type ChildRow, type CollectionName, type Collections, type Key } from 'petshop-backend-domain';
import type { RowSource } from 'wdc-framework-memory';
import { childKey, type MemoryDb } from './tables';

/** A collection's records with their lists (read-only: the stored rows are not changed through them). */
export class AssembledSource<N extends CollectionName> implements RowSource<Collections[N]> {
  #stamp = '';
  #rows: Collections[N][] = [];
  #byKey = new Map<Key, Collections[N]>();

  constructor(
    readonly db: MemoryDb,
    readonly name: N,
  ) {}

  #lists() {
    return CHILD_LISTS[this.name] ?? [];
  }

  #refresh(): void {
    const table = this.db.tables[this.name];
    const lists = this.#lists();
    const stamp = [table.version, ...lists.map((l) => this.db.child(l.table).version)].join('/');
    if (stamp === this.#stamp) return;
    const grouped = lists.map((list) => {
      const byParent = new Map<unknown, ChildRow[]>();
      for (const row of this.db.child(list.table).rows()) {
        const parent = row[list.parent];
        const rows = byParent.get(parent);
        if (rows) rows.push(row);
        else byParent.set(parent, [row]);
      }
      return { list, byParent };
    });
    const rows: Collections[N][] = [];
    const byKey = new Map<Key, Collections[N]>();
    for (const [key, stored] of table.entries()) {
      let record = stored as unknown as Collections[N];
      if (grouped.length) {
        const out: Record<string, unknown> = { ...stored };
        for (const { list, byParent } of grouped) Object.assign(out, listOf(list, byParent.get((stored as unknown as { id: unknown }).id) ?? []));
        record = out as unknown as Collections[N];
      }
      rows.push(record);
      byKey.set(key, record);
    }
    this.#rows = rows;
    this.#byKey = byKey;
    this.#stamp = stamp;
  }

  rows(): Iterable<Readonly<Collections[N]>> {
    this.#refresh();
    return this.#rows;
  }

  get(key: Key): Readonly<Collections[N]> | undefined {
    this.#refresh();
    return this.#byKey.get(key);
  }
}

/** Splits a record into the stored row (without the lists) and writes the lists to their child tables. */
export function storeRecord<N extends CollectionName>(db: MemoryDb, name: N, record: Collections[N], replace: boolean): Record<string, unknown> {
  const row: Record<string, unknown> = { ...record };
  for (const list of CHILD_LISTS[name] ?? []) {
    const child = db.child(list.table);
    const id = (record as { id: unknown }).id;
    if (replace) for (const old of [...child.rows()].filter((r) => r[list.parent] === id)) child.delete(childKey(id, old['pos']));
    for (const childRow of childRowsOf(list, id, record as Record<string, unknown>)) child.insert(childRow);
    delete row[list.field];
    delete row[`${list.field}_pt`];
    delete row[`${list.field}_it`];
  }
  return row;
}

/** Deletes a record's child rows. */
export function deleteChildren(db: MemoryDb, name: CollectionName, id: unknown): void {
  for (const list of CHILD_LISTS[name] ?? []) {
    const child = db.child(list.table);
    for (const old of [...child.rows()].filter((r) => r[list.parent] === id)) child.delete(childKey(id, old['pos']));
  }
}
