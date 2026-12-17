/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The pet shop's search side (a read model of SQL): the documents and their mappings, one folder per subject, the
 * indexers (SQL → documents, through the domain's repositories) and the search repositories (the domain's read
 * interfaces over the index). This entry runs anywhere (Orama in memory); the Elasticsearch client is in
 * `petshop-backend-search/node`.
 */
export { PetshopSearchBackend } from './petshop_search_backend';
export { oramaSearch, type OramaSearchOptions } from './orama_search';
export type { ProductDocument } from './product/product_document';
export type { ProductEntry } from './product/product_entry';
export { stockStatusOf, type ProductLevel } from './product/product_level';
export { PRODUCT_LEVEL, productDocuments, PRODUCTS_INDEX, PRODUCTS_INDEX_SETTINGS, PRODUCTS_MAX_RESULT_WINDOW } from './product/product_documents';
export { DOC_LANGUAGE, productEntries, type DocLanguage } from './product/product_entries';
export { ProductIndexer } from './product/product_indexer';
export { ProductSearchRepository } from './product/product_search_repository';
