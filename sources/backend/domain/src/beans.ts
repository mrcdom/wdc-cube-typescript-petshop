/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The domain beans (plan-repositories, decision 1): one class per entity, every field optional, with the relations
 * declared — a foreign key is a nested bean (`Pet.customer: Customer`), a collection a list of beans
 * (`Customer.pets: Pet[]`); the owned lists stored as child tables are beans of their own (`CustomerPhone`). The API
 * contract types (`CustomerRow`, `PetRow`...) stay in `petshop-shared-api`: the resources convert bean → DTO.
 */
export { Unit } from './unit/unit';
export { User } from './user/user';
export { UserUnit } from './user/user_unit';
export { Password } from './password/password';
export { Species } from './species/species';
export { Breed } from './breed/breed';
export { Customer } from './customer/customer';
export { CustomerPhone } from './customer/customer_phone';
export { Pet } from './pet/pet';
export { PetWeight } from './pet/pet_weight';
export { PetPhoto } from './pet/pet_photo';
export { Vaccine } from './vaccine/vaccine';
export { MedicalNote } from './medical_note/medical_note';
export { FileRecord } from './file_record/file_record';
export { Service } from './service/service';
export { Visit } from './visit/visit';
export { VisitService } from './visit/visit_service';
export { VisitEvent } from './visit/visit_event';
export { Category } from './category/category';
export { CategoryAttribute } from './category/category_attribute';
export { CategoryRelation } from './category/category_relation';
export { Supplier } from './supplier/supplier';
export { SupplierContact } from './supplier/supplier_contact';
export { Product } from './product/product';
export { StockLevel } from './stock_level/stock_level';
export { StockMovement } from './stock_movement/stock_movement';
export { PurchaseOrder } from './purchase_order/purchase_order';
export { PurchaseOrderItem } from './purchase_order/purchase_order_item';
export { Sale } from './sale/sale';
export { SaleItem } from './sale/sale_item';
export { SalePayment } from './sale/sale_payment';
export { CashRegister } from './cash_register/cash_register';
export { CashMovement } from './cash_register/cash_movement';
export { Campaign } from './campaign/campaign';
export { CampaignRecipient } from './campaign/campaign_recipient';
