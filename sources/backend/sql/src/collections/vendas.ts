/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `vendas`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const vendas: CollectionDef = {
  fields: [
    'id:id', 'unitId:ref', 'cashId:ref', 'sellerId:ref', 'customerId:ref', 'status:text', 'items:json', 'payments:json', 'total:int',
    'at:ts',
  ],
  criteria: { saleId: 'id', unitId: 'unitId', cashId: 'cashId', sellerId: 'sellerId', customerId: 'customerId', status: 'status', at: 'at' },
};
