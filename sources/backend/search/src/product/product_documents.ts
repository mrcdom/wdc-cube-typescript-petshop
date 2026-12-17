/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `products` index as the indexer writes it: every field of the document, the three languages' texts each at its
 * own path (`name.en`, `name.pt`, `name.it`). Its `toIndexMapping()` is the index's; the readers (`productEntries`)
 * declare the same paths with the same options, one language each.
 *
 * - The sort keys are plain keywords: they order by code point, as SQL orders them (`COLLATE "C"`).
 * - The name (each language's), the SKU and the EAN have a `fold` subfield (the `wdc_sort` normalizer: no accents, no
 *   case): where the search's folded pattern (`containingFolded`) and the search box's suggestions (`distinctValues` by
 *   a text) look, on Elasticsearch and on Orama, the values still read as they are. The category's name is kept only
 *   folded (`categorySearch`, with its `fold` subfield): nothing reads it as it is.
 * - Only what the list searches, filters, counts and orders by: the row is read from SQL by key (`rowsByKey`).
 */
import { DocElementBuilder, DocMappingBuilder, type DocElement, type DocQuery, type EsExecutor } from 'wdc-persistence-elastic';
import type { ProductDocument } from './product_document';
import type { ProductLevel } from './product_level';

/** The logical name of the index (an executor may resolve it to another: a prefix, a version). */
export const PRODUCTS_INDEX = 'products';

/** How deep a slice of the list may reach (offset + limit): past the products the demo has, and those tests add. */
export const PRODUCTS_MAX_RESULT_WINDOW = 50_000;

/** The index's own settings, merged over the mapping's (its analyzers): one shard, no replica (a demo's node). */
export const PRODUCTS_INDEX_SETTINGS = {
  index: { number_of_shards: 1, number_of_replicas: 0, max_result_window: PRODUCTS_MAX_RESULT_WINDOW },
};

/** A product's level in a unit, an element of the nested `levels`. */
// prettier-ignore
export const PRODUCT_LEVEL: DocElement<ProductLevel> = new DocElementBuilder<ProductLevel>()
  .setBeanFactory(() => ({}))
  .addI64('unitId')
  .addI32('quantity')
  .addStr('status')
  .addBit('alert')
  .build();

/** The documents of the `products` index, every language (the writes, the index's mapping). */
export function productDocuments(executor: EsExecutor): DocQuery<ProductDocument> {
  // prettier-ignore
  return new DocMappingBuilder<ProductDocument>()
    .setIndex(PRODUCTS_INDEX)
    .setBeanFactory(() => ({}))
    .setExecutor(() => executor)
    .setMaxResultWindow(PRODUCTS_MAX_RESULT_WINDOW)
    .setId('id')
    .addI64       ('id')
    .addStr       ('sku',              'sku',               { fold: 'sku.fold' })
    .addStr       ('ean',              'ean',               { fold: 'ean.fold' })
    .addStrList   ('tags')
    .addI32       ('price')
    .addI32       ('cost')
    .addBit       ('active')
    .addI64       ('categoryId')
    .addI64       ('supplierId')
    .addStr       ('nameEn',           'name.en',           { fold: 'name.en.fold' })
    .addStr       ('namePt',           'name.pt',           { fold: 'name.pt.fold' })
    .addStr       ('nameIt',           'name.it',           { fold: 'name.it.fold' })
    .addStr       ('nameSortEn',       'nameSort.en')
    .addStr       ('nameSortPt',       'nameSort.pt')
    .addStr       ('nameSortIt',       'nameSort.it')
    .addStr       ('skuSort')
    .addStr       ('categorySortEn',   'categorySort.en')
    .addStr       ('categorySortPt',   'categorySort.pt')
    .addStr       ('categorySortIt',   'categorySort.it')
    .addStr       ('supplierSort')
    .addStr       ('categorySearchEn', 'categorySearch.en', { fold: 'categorySearch.en.fold' })
    .addStr       ('categorySearchPt', 'categorySearch.pt', { fold: 'categorySearch.pt.fold' })
    .addStr       ('categorySearchIt', 'categorySearch.it', { fold: 'categorySearch.it.fold' })
    .addNestedList('levels',           PRODUCT_LEVEL)
    .addI32       ('stockTotal')
    .addStr       ('status')
    .addBit       ('alert')
    .build();
}
