/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The declared layout of every collection's table (and of its child tables), as the seed loading and the generic
 * repository of the subjects not converted yet use it: one column per field of the stored record. The schema itself
 * (types, keys, indexes) is in the migrations (`migrations.ts`); the converted subjects declare their typed tables
 * (`EnCustomer`...) and mappings (`XxxRepositoryImpl.QUERY`) in their own folders.
 *
 * - Names: the table is the collection name (`customers`); the column is the field in snake_case (`referredBy` →
 *   `referred_by`).
 * - Types (`ColumnType`): numeric keys `bigint`; integers (money in cents, weights in grams) `integer`; `YYYY-MM-DD`
 *   dates in `date` and `YYYY-MM-DDTHH:MM` timestamps in `timestamp(0)`, read back in the same text (`to_char`);
 *   the lists of `CHILD_LISTS` in their child tables (type `child`); the other lists and nested objects in `jsonb`.
 * - Translatable texts (the core's `TRANSLATABLE`): the field's column (English) and the language ones (`name_pt`,
 *   `name_it`); in the items of a child list (`events[].note`), the child table's language columns.
 */
import { COLLECTION_NAMES, type CollectionName } from 'petshop-backend-domain';
import { COLLECTIONS } from './collections';
import { mapping, type TableMapping } from './table/table-mapping';

export { SQL_TYPE, type ColumnSpec, type ColumnType } from './table/column-spec';
export { PetshopTable } from './table/petshop-table';
export type { TableMapping } from './table/table-mapping';

/** The mapping of all collections. */
export const TABLES = Object.fromEntries(COLLECTION_NAMES.map((name) => [name, mapping(name, COLLECTIONS[name])])) as Record<CollectionName, TableMapping>;

/** How each collection's criteria reach the columns (see `CollectionDef.criteria`). */
export const CRITERIA: Record<CollectionName, Readonly<Record<string, string>>> = Object.fromEntries(
  COLLECTION_NAMES.map((name) => [name, COLLECTIONS[name].criteria]),
) as Record<CollectionName, Readonly<Record<string, string>>>;

/** The load and truncation order (referenced tables before the ones referencing them). */
export const LOAD_ORDER: readonly CollectionName[] = [
  'units',
  'users',
  'passwords',
  'species',
  'breeds',
  'customers',
  'pets',
  'vaccines',
  'medical_notes',
  'services',
  'visits',
  'categories',
  'suppliers',
  'products',
  'stock_levels',
  'stock_movements',
  'purchase_orders',
  'cash_registers',
  'sales',
  'campaigns',
  'files',
];

/** Every table of the collections: each one followed by its child tables (`customers`, `customer_phones`...). */
export const TABLE_NAMES: readonly string[] = LOAD_ORDER.flatMap((name) => [name, ...TABLES[name].children.map((c) => c.list.table)]);
