/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `purchase_orders` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const purchase_orders: CollectionDef = {
  fields: ['id:id', 'supplierId:ref', 'unitId:ref', 'status:text', 'items:child', 'createdAt:ts'],
  children: { items: ['productId:ref', 'quantity:int', 'cost:int'] },
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
