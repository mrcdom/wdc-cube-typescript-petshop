/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search criteria of each entity (`XxxCriteria implements Criteria`, from wdc-persistence-domain). Each method
 * returns the field's criterion, fluently: `new VisitCriteria().unitId().eq(1).start().between(from, to)`.
 *
 * The criterion names (`unitId`, `status`...) are the ones the repositories map, through the SQL `JsonQueryBuilder`.
 * A criterion that is set
 * but not mapped is rejected (never ignored). Translatable text (breed `name`, product...) is compared in the
 * context's language.
 *
 * The fields here are the ones the resources filter on today; when migrating an area, add what is missing (and the
 * mapping in the backends' repositories).
 */

export { PetshopCriteria } from './petshop_criteria';
export { customerSituationDay, SituationCriterion } from './customer/customer_situation_criterion';
export { ContainsAllCriterion } from './contains_all_criterion';
export { WordsCriterion } from './words_criterion';
export { PRODUCT_ORDER_FIELDS, productOrderBy, productOrderTerms, type ProductOrderField } from './product/product_order';
export {
  CUSTOMER_LIST_ORDER_FIELDS,
  CUSTOMER_ORDER_FIELDS,
  customerListOrderTerms,
  customerOrderBy,
  customerOrderTerms,
  type CustomerListOrderField,
  type CustomerOrderField,
} from './customer/customer_order';
export { PET_LIST_ORDER_FIELDS, petListOrderTerms, petOrderBy, type PetListOrderField } from './pet/pet_order';
export { UnitCriteria } from './unit/unit_criteria';
export { UserCriteria } from './user/user_criteria';
export { PasswordCriteria } from './password/password_criteria';
export { SpeciesCriteria } from './species/species_criteria';
export { BreedCriteria } from './breed/breed_criteria';
export { CustomerCriteria } from './customer/customer_criteria';
export { PetCriteria } from './pet/pet_criteria';
export { VaccineCriteria, VaccineOrderBy } from './vaccine/vaccine_criteria';
export { MedicalNoteCriteria, MedicalNoteOrderBy } from './medical_note/medical_note_criteria';
export { ServiceCriteria } from './service/service_criteria';
export { VisitCriteria, VisitOrderBy } from './visit/visit_criteria';
export { CategoryCriteria } from './category/category_criteria';
export { SupplierCriteria } from './supplier/supplier_criteria';
export { ProductCriteria } from './product/product_criteria';
export { StockLevelCriteria } from './stock_level/stock_level_criteria';
export { StockMovementCriteria, StockMovementOrderBy } from './stock_movement/stock_movement_criteria';
export { PurchaseOrderCriteria, PurchaseOrderOrderBy } from './purchase_order/purchase_order_criteria';
export { SaleCriteria, SaleOrderBy } from './sale/sale_criteria';
export { CashRegisterCriteria, CashRegisterOrderBy } from './cash_register/cash_register_criteria';
export { CampaignCriteria } from './campaign/campaign_criteria';
export { FileRecordCriteria } from './file_record/file_record_criteria';
