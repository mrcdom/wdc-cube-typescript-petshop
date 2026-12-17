/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `customers` index: every field of the document (no text is translated, so the writes and the reads share one
 * mapping).
 *
 * - The sort keys are plain keywords: they order by code point, as the service's Portuguese collation orders the texts
 *   (`sortKey`).
 * - The name, the CPF and the e-mail have a `fold` subfield (the `wdc_sort` normalizer: no accents, no case), where
 *   the search's folded pattern (`containingFolded`) looks, on Elasticsearch and on Orama; the phones are one text
 *   already folded (`Words.fold`), with its `fold` subfield.
 * - Only what the list searches, filters, counts and orders by: the row is read from SQL by key (`rowsByKey`).
 * - The activity days are a nested list: "one of them within the window" is a `nested` range.
 */
import { DocElementBuilder, DocMappingBuilder, type DocElement, type DocQuery, type EsExecutor } from 'wdc-persistence-elastic';
import type { CustomerActivity } from './customer_activity';
import type { CustomerDocument } from './customer_document';

/** The logical name of the index (an executor may resolve it to another: a prefix, a version). */
export const CUSTOMERS_INDEX = 'customers';

/** How deep a slice of the list may reach (offset + limit): past the customers the demo has, and those tests add. */
export const CUSTOMERS_MAX_RESULT_WINDOW = 50_000;

/** The index's own settings, merged over the mapping's (its analyzers): one shard, no replica (a demo's node). */
export const CUSTOMERS_INDEX_SETTINGS = {
  index: { number_of_shards: 1, number_of_replicas: 0, max_result_window: CUSTOMERS_MAX_RESULT_WINDOW },
};

/** A day of activity, an element of the nested `activity`. */
// prettier-ignore
export const CUSTOMER_ACTIVITY: DocElement<CustomerActivity> = new DocElementBuilder<CustomerActivity>()
  .setBeanFactory(() => ({}))
  .addI32('day')
  .build();

/** The documents of the `customers` index (the writes, the reads, the index's mapping). */
export function customerDocuments(executor: EsExecutor): DocQuery<CustomerDocument> {
  // prettier-ignore
  return new DocMappingBuilder<CustomerDocument>()
    .setIndex(CUSTOMERS_INDEX)
    .setBeanFactory(() => ({}))
    .setExecutor(() => executor)
    .setMaxResultWindow(CUSTOMERS_MAX_RESULT_WINDOW)
    .setId('id')
    .addI64       ('id')
    .addStr       ('name',         'name',         { fold: 'name.fold' })
    .addStr       ('cpf',          'cpf',          { fold: 'cpf.fold' })
    .addStr       ('email',        'email',        { fold: 'email.fold' })
    .addI64       ('referredBy')
    .addBit       ('marketing')
    .addI32       ('balance')
    .addStr       ('createdAt')
    .addI32       ('createdDay')
    .addI64       ('unitId')
    .addI32       ('petCount')
    .addStr       ('nameSort')
    .addStr       ('cpfSort')
    .addStr       ('unitSort')
    .addStr       ('phonesSearch', 'phonesSearch', { fold: 'phonesSearch.fold' })
    .addNestedList('activity',     CUSTOMER_ACTIVITY)
    .build();
}
