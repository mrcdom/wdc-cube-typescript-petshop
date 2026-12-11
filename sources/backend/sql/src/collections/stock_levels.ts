/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `stock_levels` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const stock_levels: CollectionDef = {
  fields: ['productId:ref', 'unitId:ref', 'quantity:int', 'minimum:int', 'batch:text', 'expires:date'],
  keys: ['productId', 'unitId'],
  criteria: { productId: 'productId', unitId: 'unitId', quantity: 'quantity' },
};
