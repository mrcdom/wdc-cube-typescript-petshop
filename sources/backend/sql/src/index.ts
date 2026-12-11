/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet shop data in SQL (PostgreSQL, wdc-framework-sql): the schema (migrations), the typed tables, the core
 * repositories, the seed loading and the backend over the wdc-framework-persistence transactions.
 */
export type { PetshopApi } from 'petshop-backend-resources';
export { createSqlApi, SqlBackend, type SqlBackendOptions } from './backend';
export { loadSeed } from './load-seed';
export { migrate, MIGRATIONS, SCHEMA_LOCK, type Migration } from './migrations';
export { SqlRepository } from './repository';
export { CRITERIA, LOAD_ORDER, PetshopTable, SQL_TYPE, TABLE_NAMES, TABLES, type ColumnSpec, type ColumnType, type TableMapping } from './tables';

// :: The framework pattern (plan-repositories): the base and the converted subjects' repositories
export { SqlRepositoryBase, type ChildTable, type TranslatedColumns } from './base/sql_repository_base';
export { QueryScope } from './base/query_scope';
export { UnitRepositoryImpl } from './unit/unit_repository_impl';
export { UserMapping } from './user/user_mapping';
export { SpeciesRepositoryImpl } from './species/species_repository_impl';
export { BreedRepositoryImpl } from './breed/breed_repository_impl';
export { CustomerRepositoryImpl } from './customer/customer_repository_impl';
export { CustomerPhoneMapping } from './customer/customer_phone_mapping';
export { PetRepositoryImpl } from './pet/pet_repository_impl';
export { PetWeightMapping } from './pet/pet_weight_mapping';
export { PetPhotoMapping } from './pet/pet_photo_mapping';
export { VaccineRepositoryImpl } from './vaccine/vaccine_repository_impl';
export { MedicalNoteRepositoryImpl } from './medical_note/medical_note_repository_impl';
export { FileRecordRepositoryImpl } from './file_record/file_record_repository_impl';
export { SupplierRepositoryImpl } from './supplier/supplier_repository_impl';
export { SupplierContactMapping } from './supplier/supplier_contact_mapping';
export { PurchaseOrderRepositoryImpl } from './purchase_order/purchase_order_repository_impl';
export { PurchaseOrderItemMapping } from './purchase_order/purchase_order_item_mapping';
export { ProductMapping } from './product/product_mapping';
