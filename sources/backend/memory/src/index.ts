/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pet shop data in memory (wdc-framework-memory): the backend (tables, repositories, journal) and the ready-made
 * API over it. The service worker lives in `petshop-backend-worker`.
 */
export type { PetshopApi } from 'petshop-backend-resources';
export { createMemoryApi, loadSeed, MemoryBackend, type MemoryBackendOptions } from './backend';
export { changeId, MemoryJournal, recordId, type Change, type Journal, type JournalMeta, type StoredBlob } from './journal';
export { MemoryRepository, type RepositorySpec } from './repository';
export { buildQueries, buildSources, type Queries, type Sources } from './queries/build-queries';
export { childKey, MemoryDb, type ChildTables, type StoredRow, type Tables } from './tables';

// :: The framework pattern (plan-repositories): the base and the converted subjects' repositories
export { MemoryRepositoryBase } from './base/memory_repository_base';
export { MemoryScope } from './base/memory_scope';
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
export { CategoryRepositoryImpl } from './category/category_repository_impl';
export { CategoryAttributeMapping } from './category/category_attribute_mapping';
export { CategoryRelationMapping } from './category/category_relation_mapping';
export { ProductRepositoryImpl } from './product/product_repository_impl';
export { SupplierMapping } from './supplier/supplier_mapping';
export { StockLevelMapping } from './stock_level/stock_level_mapping';
