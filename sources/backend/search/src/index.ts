/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop's search side (a read model of SQL): the documents and their mappings, one folder per subject, the
 * indexers (SQL → documents, through the domain's repositories) and the search repositories (the domain's read
 * interfaces over the index). This entry runs anywhere (Orama in memory); the Elasticsearch client is in
 * `petshop-backend-search/node`.
 */
export { PetshopSearchBackend, type PetshopSearchOptions } from './petshop_search_backend';
export { oramaSearch, type OramaSearchOptions } from './orama_search';
export type { ProductDocument } from './product/product_document';
export type { ProductEntry } from './product/product_entry';
export { stockStatusOf, type ProductLevel } from './product/product_level';
export { PRODUCT_LEVEL, productDocuments, PRODUCTS_INDEX, PRODUCTS_INDEX_SETTINGS, PRODUCTS_MAX_RESULT_WINDOW } from './product/product_documents';
export { DOC_LANGUAGE, productEntries, type DocLanguage } from './product/product_entries';
export { ProductIndexer } from './product/product_indexer';
export { ProductSearchRepository } from './product/product_search_repository';
export type { CustomerActivity } from './customer/customer_activity';
export type { CustomerDocument } from './customer/customer_document';
export { CUSTOMER_ACTIVITY, customerDocuments, CUSTOMERS_INDEX, CUSTOMERS_INDEX_SETTINGS, CUSTOMERS_MAX_RESULT_WINDOW } from './customer/customer_documents';
export { customerSituationOf } from './customer/customer_entry_beans';
export { CustomerIndexer } from './customer/customer_indexer';
export { CustomerSearchRepository } from './customer/customer_search_repository';
export type { PetDocument } from './pet/pet_document';
export type { PetEntry } from './pet/pet_entry';
export { petDocuments, PETS_INDEX, PETS_INDEX_SETTINGS, PETS_MAX_RESULT_WINDOW } from './pet/pet_documents';
export { petEntries } from './pet/pet_entries';
export { PetIndexer } from './pet/pet_indexer';
export { PetSearchRepository } from './pet/pet_search_repository';
export type { SaleDocument } from './sale/sale_document';
export type { SaleItemFact } from './sale/sale_item_fact';
export type { SalePaymentFact } from './sale/sale_payment_fact';
export { LINE_SPAN, saleDocuments, SALE_ITEM, SALE_PAYMENT, SALES_INDEX, SALES_INDEX_SETTINGS } from './sale/sale_documents';
export { SaleConditions } from './sale/sale_conditions';
export { SaleIndexer } from './sale/sale_indexer';
export type { VisitDocument } from './visit/visit_document';
export type { VisitServiceFact } from './visit/visit_service_fact';
export { visitDocuments, VISIT_SERVICE, VISITS_INDEX, VISITS_INDEX_SETTINGS } from './visit/visit_documents';
export { VisitConditions } from './visit/visit_conditions';
export { VisitIndexer } from './visit/visit_indexer';
export { SearchAnalytics } from './analytics/search_analytics';
