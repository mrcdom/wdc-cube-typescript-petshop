/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `customers`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const customers: CollectionDef = {
  fields: [
    'id:id',
    'name:text',
    'cpf:text',
    'phones:json',
    'email:text',
    'cep:text',
    'address:text',
    'referredBy:ref',
    'marketing:bool',
    'balance:int',
    'createdAt:ts',
    'unitId:ref',
  ],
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
