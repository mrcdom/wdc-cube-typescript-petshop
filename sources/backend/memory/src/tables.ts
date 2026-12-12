/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The in-memory database: one `MemoryTable` per collection (with the translation columns) and one per child table
 * (the lists of `CHILD_LISTS`: `customer_phones`, `pet_weights`...), all under the `MemoryTransactionService`, the
 * same tables as in SQL. A collection's row does not hold the lists kept in child tables; a child row holds the parent
 * key, the position (`pos`, from 1) and the item's fields, keyed by `<parent>/<pos>`.
 */
import { CHILD_TABLES, COLLECTION_NAMES, keyOf, type ChildRow, type CollectionName, type Collections, type Key } from 'petshop-backend-domain';
import type { MemoryTable, MemoryTransactionService } from 'wdc-persistence-memory';

/** The list fields of each collection that live in child tables. */
interface ChildFields {
  users: 'unitIds';
  customers: 'phones';
  pets: 'weights' | 'photoIds';
  visits: 'serviceIds' | 'events';
  categories: 'attributes' | 'relations';
  sales: 'items' | 'payments';
  cash_registers: 'movements';
  campaigns: 'recipientIds';
  suppliers: 'contacts';
  purchase_orders: 'items';
}

/** A collection's stored row: the record without the lists kept in child tables (and with the translation columns). */
export type StoredRow<N extends CollectionName> = N extends keyof ChildFields ? Omit<Collections[N], ChildFields[N]> : Collections[N];

/** The collections' tables. */
export type Tables = { [N in CollectionName]: MemoryTable<StoredRow<N>, Key> };

/** The child tables, by name. */
export type ChildTables = Readonly<Record<string, MemoryTable<ChildRow, string>>>;

/** The in-memory database: the collections' tables and the child tables. */
export class MemoryDb {
  readonly tables: Tables;
  readonly children: ChildTables;

  constructor(tx: MemoryTransactionService) {
    const tables = {} as Record<CollectionName, MemoryTable<object, Key>>;
    for (const name of COLLECTION_NAMES) tables[name] = tx.table<object, Key>(name, (row) => keyOf(name, row as never));
    this.tables = tables as unknown as Tables;
    const children: Record<string, MemoryTable<ChildRow, string>> = {};
    for (const child of CHILD_TABLES) children[child.table] = tx.table<ChildRow, string>(child.table, (row) => childKey(row[child.parent], row['pos']));
    this.children = children;
  }

  /** A table by name (a collection's or a child table's). */
  table(name: string): MemoryTable<object, unknown> | undefined {
    return (this.tables as unknown as Record<string, MemoryTable<object, unknown>>)[name] ?? this.children[name];
  }

  /** A child table by name. */
  child(name: string): MemoryTable<ChildRow, string> {
    const table = this.children[name];
    if (!table) throw new Error(`memory: no child table ${name}`);
    return table;
  }
}

/** The key of a child row: the parent's key and the position. */
export function childKey(parent: unknown, pos: unknown): string {
  return `${String(parent)}/${String(pos)}`;
}
