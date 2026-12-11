/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The database collections (plan, section 4.3). The records are the API types
 * (`petshop-shared-api`); the few API-only collections (passwords, files) are in `password/` and
 * `file_record/`.
 */
import type {
  Breed,
  Campaign,
  CashRegister,
  Category,
  Customer,
  MedicalNote,
  Pet,
  Product,
  PurchaseOrder,
  Sale,
  Service,
  Species,
  StockLevel,
  StockMovement,
  Supplier,
  Unit,
  User,
  Vaccine,
  Visit,
  VisitEvent,
} from 'petshop-shared-api';
import type { FileRecord } from './file_record/file_record';
import type { WithTranslations } from './localized';
import type { PasswordRecord } from './password/password_record';

/** The collections and their record types (with the translation columns of translatable fields: see `localized.ts`). */
export interface Collections {
  units: Unit;
  users: User;
  passwords: PasswordRecord;
  species: WithTranslations<Species, 'name'>;
  breeds: WithTranslations<Breed, 'name' | 'group'>;
  customers: Customer;
  pets: WithTranslations<Pet, 'coat' | 'allergies'>;
  vaccines: WithTranslations<Vaccine, 'name'>;
  medical_notes: WithTranslations<MedicalNote, 'html'>;
  services: WithTranslations<Service, 'name'>;
  visits: WithTranslations<Omit<Visit, 'events'>, 'notes'> & { events: WithTranslations<VisitEvent, 'note'>[] };
  categories: WithTranslations<Category, 'name' | 'attributes'>;
  suppliers: Supplier;
  products: WithTranslations<Product, 'name' | 'line'>;
  stock_levels: StockLevel;
  stock_movements: StockMovement;
  purchase_orders: PurchaseOrder;
  sales: Sale;
  cash_registers: Omit<CashRegister, 'movements'> & { movements: WithTranslations<CashRegister['movements'][number], 'note'>[] };
  campaigns: WithTranslations<Campaign, 'title' | 'html'>;
  files: FileRecord;
}

/** Collection name. */
export type CollectionName = keyof Collections;

/** A record's key. */
export type Key = number | string;

/** Key of each collection: `id`, except stock (product × unit). */
export function keyOf<N extends CollectionName>(name: N, record: Collections[N]): Key {
  if (name === 'stock_levels') {
    const level = record as StockLevel;
    return stockKey(level.productId, level.unitId);
  }
  return (record as { id: Key }).id;
}

/** Stock key of a product in a unit. */
export function stockKey(productId: number, unitId: number): number {
  return productId * 10 + unitId;
}

/** All collections, in generation order. */
export const COLLECTION_NAMES: readonly CollectionName[] = [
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
  'sales',
  'cash_registers',
  'campaigns',
  'files',
];

/** Generated database: the records of each collection. */
export type SeedData = { [N in CollectionName]: Collections[N][] };
