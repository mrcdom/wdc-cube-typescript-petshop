/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet shop data in SQL (PostgreSQL, wdc-persistence-sql): the schema (migrations), the typed tables, the core
 * repositories, the seed loading and the backend over a database: one PGlite session (`pgliteDatabase`, here) or a Node
 * connection pool (`nodeDatabase`, in `petshop-backend-persistence/node`).
 */
export type { PetshopApi } from 'petshop-backend-business';
export { createPersistenceApi } from './backend/create_persistence_api';
export { PersistenceBackend } from './backend/persistence_backend';
export type { PersistenceBackendOptions } from './backend/persistence_backend_options';
export type { SqlDatabase } from './database/sql_database';
export { pgliteDatabase } from './database/pglite_database';
export { buildPgliteImage, PGLITE_IMAGE_OPTIONS, type PgliteImageInfo } from './database/pglite_image';
export { loadSeed } from './load-seed';
export { migrate, MIGRATIONS, SCHEMA_LOCK, type Migration } from './migrations';
export { LOAD_ORDER, SQL_TYPE, TABLE_NAMES, TABLES, type ColumnSpec, type ColumnType, type TableMapping } from './tables';

// :: The framework pattern (plan-repositories): the base and the converted subjects' repositories
export { SqlAnalytics } from './analytics/sql_analytics';
export { SqlRepositoryBase } from './base/sql_repository_base';
export type { ChildTable } from './base/child_tables';
export type { TranslatedColumns } from './base/translated_columns';
export { UnitRepositoryImpl } from './unit/unit_repository_impl';
export { UserRepositoryImpl } from './user/user_repository_impl';
export { PasswordRepositoryImpl } from './user/password_repository_impl';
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
export { CampaignRepositoryImpl } from './campaign/campaign_repository_impl';
export { CampaignRecipientMapping } from './campaign/campaign_recipient_mapping';
export { ServiceRepositoryImpl } from './service/service_repository_impl';
export { VisitRepositoryImpl } from './visit/visit_repository_impl';
export { VisitServiceMapping } from './visit/visit_service_mapping';
export { VisitEventMapping } from './visit/visit_event_mapping';
export { SupplierRepositoryImpl } from './supplier/supplier_repository_impl';
export { SupplierContactMapping } from './supplier/supplier_contact_mapping';
export { PurchaseOrderRepositoryImpl } from './purchase_order/purchase_order_repository_impl';
export { PurchaseOrderItemMapping } from './purchase_order/purchase_order_item_mapping';
export { CategoryRepositoryImpl } from './category/category_repository_impl';
export { CategoryAttributeMapping } from './category/category_attribute_mapping';
export { CategoryRelationMapping } from './category/category_relation_mapping';
export { ProductRepositoryImpl } from './product/product_repository_impl';
export { StockLevelRepositoryImpl } from './stock_level/stock_level_repository_impl';
export { StockMovementRepositoryImpl } from './stock_movement/stock_movement_repository_impl';
export { SaleRepositoryImpl } from './sale/sale_repository_impl';
export { SaleItemMapping } from './sale/sale_item_mapping';
export { SalePaymentMapping } from './sale/sale_payment_mapping';
export { CashRegisterRepositoryImpl } from './cash_register/cash_register_repository_impl';
export { CashMovementMapping } from './cash_register/cash_movement_mapping';
