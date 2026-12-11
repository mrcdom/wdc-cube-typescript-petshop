/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `stock_movements` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const stock_movements: CollectionDef = {
  fields: ['id:id', 'productId:ref', 'unitId:ref', 'kind:text', 'quantity:int', 'at:ts', 'userId:ref'],
  criteria: { movementId: 'id', productId: 'productId', unitId: 'unitId', kind: 'kind', at: 'at' },
};
