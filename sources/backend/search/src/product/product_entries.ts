/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `products` index as one language reads it: the language's texts (`name.pt`...) under the plain names of
 * `ProductEntry`, the other fields as `productDocuments` declares them (the same paths and options: the same index).
 */
import type { Locale } from 'petshop-backend-domain';
import { DocMappingBuilder, type DocQuery, type EsExecutor } from 'wdc-persistence-elastic';
import { PRODUCT_LEVEL, PRODUCTS_INDEX, PRODUCTS_MAX_RESULT_WINDOW } from './product_documents';
import type { ProductEntry } from './product_entry';

/** The path segment of each language's texts. */
export type DocLanguage = 'en' | 'pt' | 'it';

/** The language of a request's locale. */
export const DOC_LANGUAGE: Readonly<Record<Locale, DocLanguage>> = { 'en-US': 'en', 'pt-BR': 'pt', 'it-IT': 'it' };

/** The documents read in a language. */
export function productEntries(language: DocLanguage, executor: EsExecutor): DocQuery<ProductEntry> {
  const l = language;
  // prettier-ignore
  return new DocMappingBuilder<ProductEntry>()
    .setIndex(PRODUCTS_INDEX)
    .setBeanFactory(() => ({}))
    .setExecutor(() => executor)
    .setMaxResultWindow(PRODUCTS_MAX_RESULT_WINDOW)
    .setId('id')
    .addI64       ('id')
    .addStr       ('sku',            'sku',                 { fold: 'sku.fold' })
    .addStr       ('ean')
    .addStrList   ('tags')
    .addI32       ('price')
    .addI32       ('cost')
    .addBit       ('active')
    .addI64       ('categoryId')
    .addI64       ('supplierId')
    .addStr       ('supplierName')
    .addStr       ('name',           `name.${l}`,           { fold: `name.${l}.fold` })
    .addStr       ('line',           `line.${l}`)
    .addStr       ('nameSort',       `nameSort.${l}`)
    .addStr       ('skuSort')
    .addStr       ('categorySort',   `categorySort.${l}`)
    .addStr       ('supplierSort')
    .addStr       ('nameSearch',     `nameSearch.${l}`,     { fold: `nameSearch.${l}.fold` })
    .addStr       ('skuSearch',      'skuSearch',           { fold: 'skuSearch.fold' })
    .addStr       ('eanSearch',      'eanSearch',           { fold: 'eanSearch.fold' })
    .addStr       ('categorySearch', `categorySearch.${l}`, { fold: `categorySearch.${l}.fold` })
    .addNestedList('levels',         PRODUCT_LEVEL)
    .addI32       ('stockTotal')
    .addI32       ('minimumTotal')
    .addStr       ('status')
    .addBit       ('alert')
    .build();
}
