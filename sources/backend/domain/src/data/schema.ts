/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * As coleções da base (plano, seção 4.3). Os registros são os tipos da API
 * (`petshop-shared-api`); as poucas coleções só da API (senhas, arquivos) estão em `password/` e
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

/** As coleções e o tipo dos registros (com as colunas de tradução dos campos traduzíveis: ver `localized.ts`). */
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

/** Nome de coleção. */
export type CollectionName = keyof Collections;

/** Chave de um registro. */
export type Key = number | string;

/** Chave de cada coleção: `id`, exceto o estoque (produto × unidade). */
export function keyOf<N extends CollectionName>(name: N, record: Collections[N]): Key {
  if (name === 'stock_levels') {
    const level = record as StockLevel;
    return stockKey(level.productId, level.unitId);
  }
  return (record as { id: Key }).id;
}

/** Chave do estoque de um produto numa unidade. */
export function stockKey(productId: number, unitId: number): number {
  return productId * 10 + unitId;
}

/** Todas as coleções, na ordem de geração. */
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

/** Base gerada: os registros de cada coleção. */
export type SeedData = { [N in CollectionName]: Collections[N][] };
