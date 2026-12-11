/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The repositories of each entity (interfaces; the backends implement them). The entity is the contract type
 * (`petshop-shared-api`), as the request sees it: translatable texts in the context's language, without the
 * translation columns (see `localized.ts`).
 *
 * Rules common to all of them (what a backend must honor):
 *
 * - **Projection:** the whole entity. The demo does not trim fields; `newProjection()` exists because of the
 *   framework's contract and its result is ignored.
 * - **Order:** without `orderBy`, the table order (insertion order; in SQL, the key).
 * - **Ceiling:** `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error). `list` has NO
 *   ceiling: it is an internal server read (stock, sales, reports scan the collection); never return its result
 *   straight to the client without paging.
 * - **Language:** reads in the context's language (the language column, if filled; otherwise the default, in
 *   English); writes to the language column, with the `delocalize` rules: a new record also counts for the default;
 *   text that already arrives with the columns (`name_pt`...) is stored as it came.
 * - **Writes:** `update` stores the whole entity: what the `newBean` brings replaces; what it does not bring stays as
 *   it was. `save` inserts or replaces (by key) and returns the entity as the context sees it. `create` gives the
 *   sequence's next id. `delete` removes the rows that match the criteria.
 * - Writes happen inside `transactions.required(...)` (the router opens one per request that writes).
 */

export type { PetshopRepository, VersionStamp } from './petshop_repository';
export type { SequencedRepository } from './sequenced_repository';
export type { StockLevelKey } from './stock_level/stock_level_key';
export type { UnitRepository } from './unit/unit_repository';
export type { UserRepository } from './user/user_repository';
export type { PasswordRepository } from './password/password_repository';
export type { SpeciesRepository } from './species/species_repository';
export type { BreedRepository } from './breed/breed_repository';
export type { CustomerRepository } from './customer/customer_repository';
export type { PetRepository } from './pet/pet_repository';
export type { VaccineRepository } from './vaccine/vaccine_repository';
export type { MedicalNoteRepository } from './medical_note/medical_note_repository';
export type { ServiceRepository } from './service/service_repository';
export type { VisitRepository } from './visit/visit_repository';
export type { CategoryRepository } from './category/category_repository';
export type { SupplierRepository } from './supplier/supplier_repository';
export type { ProductRepository } from './product/product_repository';
export type { StockLevelRepository } from './stock_level/stock_level_repository';
export type { StockMovementRepository } from './stock_movement/stock_movement_repository';
export type { PurchaseOrderRepository } from './purchase_order/purchase_order_repository';
export type { SaleRepository } from './sale/sale_repository';
export type { CashRegisterRepository } from './cash_register/cash_register_repository';
export type { CampaignRepository } from './campaign/campaign_repository';
export type { FileRecordRepository } from './file_record/file_record_repository';
