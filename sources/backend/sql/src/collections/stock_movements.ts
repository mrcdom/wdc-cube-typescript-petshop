/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `stock_movements` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const stock_movements: CollectionDef = {
  fields: ['id:id', 'productId:ref', 'unitId:ref', 'kind:text', 'quantity:int', 'at:ts', 'userId:ref'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
