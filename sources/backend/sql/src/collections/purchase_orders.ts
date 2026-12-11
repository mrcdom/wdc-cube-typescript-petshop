/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `purchase_orders` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const purchase_orders: CollectionDef = {
  fields: ['id:id', 'supplierId:ref', 'unitId:ref', 'status:text', 'items:json', 'createdAt:ts'],
  criteria: { orderId: 'id', supplierId: 'supplierId', unitId: 'unitId', status: 'status', createdAt: 'createdAt' },
};
