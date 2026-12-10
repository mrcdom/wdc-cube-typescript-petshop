/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios de busca de cada entidade (`XxxCriteria implements Criteria`, do wdc-framework-domain). Cada método
 * devolve o critério do campo, fluente: `new VisitCriteria().unitId().eq(1).start().between(de, ate)`.
 *
 * Os nomes dos critérios (`unitId`, `status`...) são os que os repositórios mapeiam: na memória, pelo
 * `MemoryQueryBuilder.addCriterion(nome, coluna)`; no SQL, pelo `JsonQueryBuilder`. Critério ligado sem mapeamento é
 * recusado (nunca ignorado). Texto traduzível (`name` de raça, produto...) é comparado no idioma do contexto.
 *
 * Os campos aqui são os que os recursos filtram hoje; ao migrar uma área, acrescente o que faltar (e o mapeamento
 * nos repositórios dos backends).
 */

export { PetshopCriteria } from './petshop_criteria';
export { customerSituationDay, SituationCriterion } from './customer/customer_situation_criterion';
export { CUSTOMER_ORDER_FIELDS, customerOrderBy, customerOrderTerms, type CustomerOrderField } from './customer/customer_order';
export { UnitCriteria } from './unit/unit_criteria';
export { UserCriteria } from './user/user_criteria';
export { PasswordCriteria } from './password/password_criteria';
export { SpeciesCriteria } from './species/species_criteria';
export { BreedCriteria } from './breed/breed_criteria';
export { CustomerCriteria } from './customer/customer_criteria';
export { PetCriteria } from './pet/pet_criteria';
export { VaccineCriteria } from './vaccine/vaccine_criteria';
export { MedicalNoteCriteria } from './medical_note/medical_note_criteria';
export { ServiceCriteria } from './service/service_criteria';
export { VisitCriteria } from './visit/visit_criteria';
export { CategoryCriteria } from './category/category_criteria';
export { SupplierCriteria } from './supplier/supplier_criteria';
export { ProductCriteria } from './product/product_criteria';
export { StockLevelCriteria } from './stock_level/stock_level_criteria';
export { StockMovementCriteria } from './stock_movement/stock_movement_criteria';
export { PurchaseOrderCriteria } from './purchase_order/purchase_order_criteria';
export { SaleCriteria } from './sale/sale_criteria';
export { CashRegisterCriteria } from './cash_register/cash_register_criteria';
export { CampaignCriteria } from './campaign/campaign_criteria';
export { FileRecordCriteria } from './file_record/file_record_criteria';
