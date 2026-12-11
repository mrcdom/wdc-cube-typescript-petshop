/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `customers` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const customers: CollectionDef = {
  fields: [
    'id:id',
    'name:text',
    'cpf:text',
    'phones:child',
    'email:text',
    'cep:text',
    'address:text',
    'referredBy:ref',
    'marketing:bool',
    'balance:int',
    'createdAt:ts',
    'unitId:ref',
  ],
  children: { phones: ['phone:text'] },
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
