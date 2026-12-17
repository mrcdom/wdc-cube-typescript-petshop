/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The `pets` index as one language reads it: the language's texts (`speciesSort.pt`...) under the plain names of
 * `PetEntry`, the other fields as `petDocuments` declares them (the same paths and options: the same index).
 */
import { DocMappingBuilder, type DocQuery, type EsExecutor } from 'wdc-persistence-elastic';
import type { DocLanguage } from '../product/product_entries';
import { PETS_INDEX, PETS_MAX_RESULT_WINDOW } from './pet_documents';
import type { PetEntry } from './pet_entry';

/** The documents read in a language. */
export function petEntries(language: DocLanguage, executor: EsExecutor): DocQuery<PetEntry> {
  const l = language;
  // prettier-ignore
  return new DocMappingBuilder<PetEntry>()
    .setIndex(PETS_INDEX)
    .setBeanFactory(() => ({}))
    .setExecutor(() => executor)
    .setMaxResultWindow(PETS_MAX_RESULT_WINDOW)
    .setId('id')
    .addI64('id')
    .addStr('name',           'name',                { fold: 'name.fold' })
    .addStr('size')
    .addI32('sizeRank')
    .addStr('birth')
    .addI64('customerId')
    .addStr('speciesId')
    .addI64('breedId')
    .addStr('nameSort')
    .addStr('customerSort')
    .addStr('speciesSort',    `speciesSort.${l}`)
    .addStr('breedSort',      `breedSort.${l}`)
    .addStr('customerSearch', 'customerSearch',      { fold: 'customerSearch.fold' })
    .addStr('speciesSearch',  `speciesSearch.${l}`,  { fold: `speciesSearch.${l}.fold` })
    .addStr('breedSearch',    `breedSearch.${l}`,    { fold: `breedSearch.${l}.fold` })
    .build();
}
