/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `pets` collection: the record fields and the criteria.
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
  criteria: {
    petId: 'id',
    customerId: 'customerId',
    speciesId: 'speciesId',
    breedId: 'breedId',
    name: 'name',
    size: 'size',
    fatherId: 'fatherId',
    motherId: 'motherId',
  },
};
