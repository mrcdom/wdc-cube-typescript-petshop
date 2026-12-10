/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `pets`: os campos do registro e os critérios.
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
    'weights:json',
    'photoIds:json',
    'mainPhotoId:ref',
    'fatherId:ref',
    'motherId:ref',
    'allergies:text',
  ],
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
