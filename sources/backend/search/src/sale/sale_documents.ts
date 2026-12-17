/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `sales` index: every field of the document (no text is translated, so the writes and the reads share one
 * mapping). With the facts (Elasticsearch; Orama where the browser holds them): they are for the aggregates.
 *
 * - `at` is a keyword (`YYYY-MM-DDTHH:MM`): its order is the text's, as SQL's over the minute; its ranges are over
 *   `minute` (`text_minute.ts`: the same answers, also on Orama, which compares no texts). `day` is the date the
 *   aggregates group by (`Group.day`, a `date_histogram`).
 * - The sort keys are plain keywords (`sortKey`: the Portuguese collation as code points); the search texts are folded
 *   (`Words.fold`), looked for on their `fold` subfield (`containingFolded`).
 * - The items and the payments are nested lists: the aggregates over them read their elements.
 * - The fields every document (element) has are `required`: their groups have no null one to read.
 */
import { DocElementBuilder, DocMappingBuilder, type DocElement, type DocQuery, type EsExecutor } from 'wdc-persistence-elastic';
import type { SaleDocument } from './sale_document';
import type { SaleItemFact } from './sale_item_fact';
import type { SalePaymentFact } from './sale_payment_fact';

/** The logical name of the index (an executor may resolve it to another: a prefix, a version). */
export const SALES_INDEX = 'sales';

/** The index's own settings: one shard, no replica (a demo's node); the export reads it by `stream`, not by pages. */
export const SALES_INDEX_SETTINGS = {
  index: { number_of_shards: 1, number_of_replicas: 0 },
};

/** A line's comparable number: the sale's (the visit's) key × `LINE_SPAN` + the position (a sale has fewer lines). */
export const LINE_SPAN = 1_000_000;

const REQUIRED = { required: true } as const;

/** An item, an element of the nested `items`. */
// prettier-ignore
export const SALE_ITEM: DocElement<SaleItemFact> = new DocElementBuilder<SaleItemFact>()
  .setBeanFactory(() => ({}))
  .addI32('position',      'position',      REQUIRED)
  .addStr('kind',          'kind',          REQUIRED)
  .addI64('refId',         'refId',         REQUIRED)
  .addI32('quantity',      'quantity',      REQUIRED)
  .addI32('price',         'price',         REQUIRED)
  .addI32('discount',      'discount',      REQUIRED)
  .addI64('revenue',       'revenue',       REQUIRED)
  .addI64('line',          'line',          REQUIRED)
  .addI64('unitId',        'unitId',        REQUIRED)
  .addI64('customerId')
  .addI64('categoryId')
  .addI64('topCategoryId')
  .build();

/** A payment, an element of the nested `payments`. */
// prettier-ignore
export const SALE_PAYMENT: DocElement<SalePaymentFact> = new DocElementBuilder<SalePaymentFact>()
  .setBeanFactory(() => ({}))
  .addI32('position',     'position',     REQUIRED)
  .addStr('method',       'method',       REQUIRED)
  .addI32('amount',       'amount',       REQUIRED)
  .addI32('installments', 'installments', REQUIRED)
  .build();

/** The documents of the `sales` index (the writes, the reads, the index's mapping). */
export function saleDocuments(executor: EsExecutor): DocQuery<SaleDocument> {
  // prettier-ignore
  return new DocMappingBuilder<SaleDocument>()
    .setIndex(SALES_INDEX)
    .setBeanFactory(() => ({}))
    .setExecutor(() => executor)
    .setId('id')
    .addI64       ('id',             'id',             REQUIRED)
    .addI64       ('unitId',         'unitId',         REQUIRED)
    .addStr       ('unitName')
    .addI64       ('cashId')
    .addI64       ('sellerId')
    .addStr       ('sellerName')
    .addI64       ('customerId')
    .addStr       ('customerName')
    .addStr       ('status',         'status',         REQUIRED)
    .addI32       ('total',          'total',          REQUIRED)
    .addStr       ('at',             'at',             REQUIRED)
    .addF64       ('minute',         'minute',         REQUIRED)
    .addDate      ('day',            'day',            { required: true, format: 'yyyy-MM-dd' })
    .addI32       ('itemCount',      'itemCount',      REQUIRED)
    .addStr       ('unitSort')
    .addStr       ('sellerSort')
    .addStr       ('customerSort')
    .addStr       ('idSearch',       'idSearch',       { fold: 'idSearch.fold' })
    .addStr       ('sellerSearch',   'sellerSearch',   { fold: 'sellerSearch.fold' })
    .addStr       ('customerSearch', 'customerSearch', { fold: 'customerSearch.fold' })
    .addStrList   ('productIds')
    .addStrList   ('methods')
    .addNestedList('items',          SALE_ITEM)
    .addNestedList('payments',       SALE_PAYMENT)
    .build();
}
