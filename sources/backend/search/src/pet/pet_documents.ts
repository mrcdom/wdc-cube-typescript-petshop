/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `pets` index as the indexer writes it: every field of the document, the three languages' texts each at its own
 * path (`speciesSort.en`, `speciesSort.pt`, `speciesSort.it`). Its `toIndexMapping()` is the index's; the readers
 * (`petEntries`) declare the same paths with the same options, one language each.
 *
 * - The sort keys are plain keywords: they order by code point, as the service's Portuguese collation orders the texts
 *   (`sortKey`).
 * - The search texts are already folded (`Words.fold`); a `fold` subfield (the `wdc_sort` normalizer) is where the
 *   folded pattern (`containingFolded`) looks, on Elasticsearch and on Orama — the pet's name has one of its own.
 * - Only what the list searches, filters, counts and orders by: the row is read from SQL by key (`rowsByKey`).
 */
import { DocMappingBuilder, type DocQuery, type EsExecutor } from 'wdc-persistence-elastic';
import type { PetDocument } from './pet_document';

/** The logical name of the index (an executor may resolve it to another: a prefix, a version). */
export const PETS_INDEX = 'pets';

/** How deep a slice of the list may reach (offset + limit): past the pets the demo has, and those tests add. */
export const PETS_MAX_RESULT_WINDOW = 50_000;

/** The index's own settings, merged over the mapping's (its analyzers): one shard, no replica (a demo's node). */
export const PETS_INDEX_SETTINGS = {
  index: { number_of_shards: 1, number_of_replicas: 0, max_result_window: PETS_MAX_RESULT_WINDOW },
};

/** The documents of the `pets` index, every language (the writes, the index's mapping). */
export function petDocuments(executor: EsExecutor): DocQuery<PetDocument> {
  // prettier-ignore
  return new DocMappingBuilder<PetDocument>()
    .setIndex(PETS_INDEX)
    .setBeanFactory(() => ({}))
    .setExecutor(() => executor)
    .setMaxResultWindow(PETS_MAX_RESULT_WINDOW)
    .setId('id')
    .addI64('id')
    .addStr('name',            'name',              { fold: 'name.fold' })
    .addStr('size')
    .addI32('sizeRank')
    .addStr('birth')
    .addI64('customerId')
    .addStr('speciesId')
    .addI64('breedId')
    .addStr('nameSort')
    .addStr('customerSort')
    .addStr('speciesSortEn',   'speciesSort.en')
    .addStr('speciesSortPt',   'speciesSort.pt')
    .addStr('speciesSortIt',   'speciesSort.it')
    .addStr('breedSortEn',     'breedSort.en')
    .addStr('breedSortPt',     'breedSort.pt')
    .addStr('breedSortIt',     'breedSort.it')
    .addStr('customerSearch',  'customerSearch',    { fold: 'customerSearch.fold' })
    .addStr('speciesSearchEn', 'speciesSearch.en',  { fold: 'speciesSearch.en.fold' })
    .addStr('speciesSearchPt', 'speciesSearch.pt',  { fold: 'speciesSearch.pt.fold' })
    .addStr('speciesSearchIt', 'speciesSearch.it',  { fold: 'speciesSearch.it.fold' })
    .addStr('breedSearchEn',   'breedSearch.en',    { fold: 'breedSearch.en.fold' })
    .addStr('breedSearchPt',   'breedSearch.pt',    { fold: 'breedSearch.pt.fold' })
    .addStr('breedSearchIt',   'breedSearch.it',    { fold: 'breedSearch.it.fold' })
    .build();
}
