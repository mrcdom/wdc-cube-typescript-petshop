/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The repositories of each entity: the framework interfaces (`XxxRepository extends Repository<Xxx, XxxCriteria, K>`,
 * one per entity, in the subject's folder, with the defaults of the Java interfaces in a namesake object), and the
 * helpers over any of them (`fetchByKey`, `fetchAll`, `fetchOne`). The implementations are in petshop-backend-persistence
 * (`XxxRepositoryImpl`, over SQL).
 */

export type { StockLevelKey } from './stock_level/stock_level_key';
export type { StockTotals } from './stock_level/stock_totals';
export type { SaleDayTotals } from './sale/sale_day_totals';
export type { SalePaymentTotals } from './sale/sale_payment_totals';
export type { SaleProductTotals } from './sale/sale_product_totals';
export type { SaleCategoryTotals } from './sale/sale_category_totals';
export type { SaleCategoryProductTotals } from './sale/sale_category_product_totals';
export type { VisitDayCounts } from './visit/visit_day_counts';
export type { VisitServiceLines } from './visit/visit_service_lines';
export type { VisitedBreed } from './visit/visited_breed';
export { UnitRepository } from './unit/unit_repository';
export { UserRepository } from './user/user_repository';
export { PasswordRepository } from './password/password_repository';
export { SpeciesRepository } from './species/species_repository';
export { BreedRepository } from './breed/breed_repository';
export { CustomerRepository } from './customer/customer_repository';
export type { CustomerListRepository } from './customer/customer_list_repository';
export { PetRepository } from './pet/pet_repository';
export type { PetListRepository } from './pet/pet_list_repository';
export type { PetPanelCount } from './pet/pet_panel';
export { VaccineRepository } from './vaccine/vaccine_repository';
export { MedicalNoteRepository } from './medical_note/medical_note_repository';
export { ServiceRepository } from './service/service_repository';
export { VisitRepository } from './visit/visit_repository';
export { CategoryRepository } from './category/category_repository';
export { SupplierRepository } from './supplier/supplier_repository';
export { ProductRepository } from './product/product_repository';
export { PRODUCT_DISTINCT_FIELDS, type ProductDistinctField, type ProductListRepository } from './product/product_list_repository';
export type { ProductPanel, ProductPanelAsk } from './product/product_panel';
export { StockLevelRepository } from './stock_level/stock_level_repository';
export { StockMovementRepository } from './stock_movement/stock_movement_repository';
export { PurchaseOrderRepository } from './purchase_order/purchase_order_repository';
export { SaleRepository } from './sale/sale_repository';
export { CashRegisterRepository } from './cash_register/cash_register_repository';
export { CampaignRepository } from './campaign/campaign_repository';
export { FileRecordRepository } from './file_record/file_record_repository';
export { fetchAll, fetchByKey, fetchOne } from './repository_defaults';
