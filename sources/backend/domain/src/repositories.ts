/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The repositories of each entity: the framework interfaces (`XxxRepository extends Repository<Xxx, XxxCriteria, K>`,
 * one per entity, in the subject's folder, with the defaults of the Java interfaces in a namesake object) and, for the
 * subjects not converted yet, the generic repository the backends still serve them with.
 *
 * TEMPORARY (plan-repositories, phase 2): `PetshopRepository` and `SequencedRepository` are the generic repository
 * over the API types (`petshop-shared-api`), as the request sees them: translatable texts in the context's language,
 * without the translation columns (see `localized.ts`). Its rules:
 *
 * - **Projection:** the whole entity (the criteria's projection is ignored).
 * - **Order:** without `orderBy`, the table order (insertion order; in SQL, the key).
 * - **Ceiling:** `fetch` follows the `RowCap`. `list` has NO ceiling: an internal server read; never return its result
 *   straight to the client without paging.
 * - **Language:** reads in the context's language; writes to the language column, with the `delocalize` rules.
 * - **Writes:** `update` stores the whole entity: what the `newBean` brings replaces; what it does not bring stays as
 *   it was. `save` inserts or replaces (by key). `create` gives the sequence's next id. `delete` removes the rows that
 *   match the criteria. The lists kept in child tables are rewritten with the record.
 * - Writes happen inside `transactions.required(...)` (the router opens one per request that writes).
 */

export type { PetshopRepository, VersionStamp } from './petshop_repository';
export type { SequencedRepository } from './sequenced_repository';
export type { StockLevelKey } from './stock_level/stock_level_key';
export type { StockTotals } from './stock_level/stock_totals';
export { UnitRepository } from './unit/unit_repository';
export { UserRepository } from './user/user_repository';
export { PasswordRepository } from './password/password_repository';
export { SpeciesRepository } from './species/species_repository';
export { BreedRepository } from './breed/breed_repository';
export { CustomerRepository } from './customer/customer_repository';
export { PetRepository } from './pet/pet_repository';
export { VaccineRepository } from './vaccine/vaccine_repository';
export { MedicalNoteRepository } from './medical_note/medical_note_repository';
export { ServiceRepository } from './service/service_repository';
export { VisitRepository } from './visit/visit_repository';
export { CategoryRepository } from './category/category_repository';
export { SupplierRepository } from './supplier/supplier_repository';
export { ProductRepository } from './product/product_repository';
export { StockLevelRepository } from './stock_level/stock_level_repository';
export { StockMovementRepository } from './stock_movement/stock_movement_repository';
export { PurchaseOrderRepository } from './purchase_order/purchase_order_repository';
export { SaleRepository } from './sale/sale_repository';
export { CashRegisterRepository } from './cash_register/cash_register_repository';
export { CampaignRepository } from './campaign/campaign_repository';
export { FileRecordRepository } from './file_record/file_record_repository';
export { fetchAll, fetchByKey } from './repository_defaults';
