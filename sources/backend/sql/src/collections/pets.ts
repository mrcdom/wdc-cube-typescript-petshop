/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `pets` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const pets: CollectionDef = {
  fields: [
    'id:id',
    'customerId:ref',
    'name:text',
    'speciesId:text',
    'breedId:ref',
    'size:text',
    'sex:text',
    'coat:text',
    'birth:date',
    'neutered:bool',
    'weights:child',
    'photoIds:child',
    'mainPhotoId:ref',
    'fatherId:ref',
    'motherId:ref',
    'allergies:text',
  ],
  children: { weights: ['date:date', 'grams:int'], photoIds: ['fileId:ref'] },
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
