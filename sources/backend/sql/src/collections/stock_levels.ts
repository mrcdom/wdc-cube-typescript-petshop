/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `stock_levels` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const stock_levels: CollectionDef = {
  fields: ['productId:ref', 'unitId:ref', 'quantity:int', 'minimum:int', 'batch:text', 'expires:date'],
  keys: ['productId', 'unitId'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
