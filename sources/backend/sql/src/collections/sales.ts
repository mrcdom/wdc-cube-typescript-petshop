/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `sales` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const sales: CollectionDef = {
  fields: ['id:id', 'unitId:ref', 'cashId:ref', 'sellerId:ref', 'customerId:ref', 'status:text', 'items:child', 'payments:child', 'total:int', 'at:ts'],
  children: {
    items: ['kind:text', 'refId:ref', 'quantity:int', 'price:int', 'discount:int'],
    payments: ['method:text', 'amount:int', 'installments:int'],
  },
  criteria: { saleId: 'id', unitId: 'unitId', cashId: 'cashId', sellerId: 'sellerId', customerId: 'customerId', status: 'status', at: 'at' },
};
