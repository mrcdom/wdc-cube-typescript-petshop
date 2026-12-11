/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The lists of a record that are stored as child tables (plan-repositories §6): one row per item, keyed by the parent
 * and the item's position (`pos`, from 1, in list order). The seed and the API types keep the lists nested
 * (`customer.phones`); the backends split them into the child table when loading and writing, and gather them back
 * when reading.
 *
 * The names here are the row fields (camelCase); SQL turns them into snake_case columns (`customer_id`), memory keeps
 * them as they are. Lists that are not here (unit hours and holidays, service prices, product tags, medical note
 * attachments) stay as a JSON value in the record.
 */
import type { CollectionName } from './schema';

/** A list stored as a child table. */
export interface ChildList {
  /** The parent's list field (`phones`). */
  readonly field: string;
  /** The child table (`customer_phones`). */
  readonly table: string;
  /** The child row's field with the parent key (`customerId`). */
  readonly parent: string;
  /** Scalar list: the child row's field with the item (`phone`). Absent for lists of objects. */
  readonly value?: string;
  /** List of objects: the item's fields, in order. */
  readonly fields?: readonly string[];
  /**
   * Translatable text: for a list of objects, the item fields with language columns (`note` → `note_pt`, `note_it`);
   * for a scalar list, `[value]`, and then the whole list is translatable (`attributes`, `attributes_pt`...), stored
   * as one language column per item (`name`, `name_pt`, `name_it`).
   */
  readonly translatable?: readonly string[];
}

/** The child tables of each collection. */
export const CHILD_LISTS: Partial<Record<CollectionName, readonly ChildList[]>> = {
  users: [{ field: 'unitIds', table: 'user_units', parent: 'userId', value: 'unitId' }],
  customers: [{ field: 'phones', table: 'customer_phones', parent: 'customerId', value: 'phone' }],
  pets: [
    { field: 'weights', table: 'pet_weights', parent: 'petId', fields: ['date', 'grams'] },
    { field: 'photoIds', table: 'pet_photos', parent: 'petId', value: 'fileId' },
  ],
  visits: [
    { field: 'serviceIds', table: 'visit_services', parent: 'visitId', value: 'serviceId' },
    { field: 'events', table: 'visit_events', parent: 'visitId', fields: ['at', 'status', 'userId', 'note'], translatable: ['note'] },
  ],
  categories: [
    { field: 'attributes', table: 'category_attributes', parent: 'categoryId', value: 'name', translatable: ['name'] },
    { field: 'relations', table: 'category_relations', parent: 'categoryId', fields: ['kind', 'targetId'] },
  ],
  sales: [
    { field: 'items', table: 'sale_items', parent: 'saleId', fields: ['kind', 'refId', 'quantity', 'price', 'discount'] },
    { field: 'payments', table: 'sale_payments', parent: 'saleId', fields: ['method', 'amount', 'installments'] },
  ],
  cash_registers: [{ field: 'movements', table: 'cash_movements', parent: 'cashRegisterId', fields: ['kind', 'amount', 'at', 'note'], translatable: ['note'] }],
  campaigns: [{ field: 'recipientIds', table: 'campaign_recipients', parent: 'campaignId', value: 'customerId' }],
  suppliers: [{ field: 'contacts', table: 'supplier_contacts', parent: 'supplierId', fields: ['name', 'phone', 'email'] }],
  purchase_orders: [{ field: 'items', table: 'purchase_order_items', parent: 'orderId', fields: ['productId', 'quantity', 'cost'] }],
};

/** Every child table, with its collection. */
export const CHILD_TABLES: readonly (ChildList & { readonly collection: CollectionName })[] = Object.entries(CHILD_LISTS).flatMap(([collection, lists]) =>
  lists!.map((list) => ({ ...list, collection: collection as CollectionName })),
);

/** The language suffixes of the translation columns. */
const SUFFIXES = ['pt', 'it'] as const;

/** A child row: the parent key, the position and the item's fields. */
export type ChildRow = Record<string, unknown>;

/** The child rows of a record's list (the parent key and the position, then the item's fields). */
export function childRowsOf(list: ChildList, parentKey: unknown, record: Record<string, unknown>): ChildRow[] {
  const items = (record[list.field] as unknown[] | undefined) ?? [];
  if (list.value && list.translatable) {
    // a translatable scalar list: one row per position of the longest language list
    const byLanguage = SUFFIXES.map((s) => (record[`${list.field}_${s}`] as unknown[] | undefined) ?? []);
    const size = Math.max(items.length, ...byLanguage.map((l) => l.length));
    return Array.from({ length: size }, (_, i) => {
      const row: ChildRow = { [list.parent]: parentKey, pos: i + 1, [list.value!]: items[i] ?? null };
      SUFFIXES.forEach((s, j) => (row[`${list.value}_${s}`] = byLanguage[j]![i] ?? null));
      return row;
    });
  }
  return items.map((item, i) => {
    const row: ChildRow = { [list.parent]: parentKey, pos: i + 1 };
    if (list.value) {
      row[list.value] = item;
      return row;
    }
    const source = item as Record<string, unknown>;
    for (const field of list.fields ?? []) row[field] = source[field] ?? null;
    for (const field of list.translatable ?? []) for (const s of SUFFIXES) row[`${field}_${s}`] = source[`${field}_${s}`] ?? null;
    return row;
  });
}

/**
 * The record's list back from its child rows (in position order). Translation columns come back only when filled,
 * as the stored record had them.
 */
export function listOf(list: ChildList, rows: readonly ChildRow[]): Record<string, unknown> {
  const sorted = [...rows].sort((a, b) => (a['pos'] as number) - (b['pos'] as number));
  if (list.value && list.translatable) {
    const out: Record<string, unknown> = { [list.field]: sorted.map((r) => r[list.value!]).filter((v) => v !== null && v !== undefined) };
    for (const s of SUFFIXES) {
      const values = sorted.map((r) => r[`${list.value}_${s}`]).filter((v) => v !== null && v !== undefined);
      if (values.length) out[`${list.field}_${s}`] = values;
    }
    return out;
  }
  if (list.value) return { [list.field]: sorted.map((r) => r[list.value!]) };
  return {
    [list.field]: sorted.map((r) => {
      const item: Record<string, unknown> = {};
      for (const field of list.fields ?? []) item[field] = r[field];
      for (const field of list.translatable ?? []) {
        for (const s of SUFFIXES) {
          const value = r[`${field}_${s}`];
          if (value !== null && value !== undefined) item[`${field}_${s}`] = value;
        }
      }
      return item;
    }),
  };
}
