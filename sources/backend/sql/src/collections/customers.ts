/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `customers` collection: the record fields and the criteria.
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
  criteria: {
    customerId: 'id',
    unitId: 'unitId',
    cpf: 'cpf',
    name: 'name',
    email: 'email',
    referredBy: 'referredBy',
    createdAt: 'createdAt',
    balance: 'balance',
    marketing: 'marketing',
    situation: 'situation:',
  },
};
