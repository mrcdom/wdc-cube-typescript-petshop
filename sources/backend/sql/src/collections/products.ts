/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `products` collection: the record fields (the seed loading's layout).
 */
import type { CollectionDef } from './collection-def';

export const products: CollectionDef = {
  fields: ['id:id', 'sku:text', 'ean:text', 'name:text', 'line:text?', 'categoryId:ref', 'tags:json', 'price:int', 'cost:int', 'supplierId:ref', 'active:bool'],
  // converted (XxxRepositoryImpl): the layout only feeds the seed loading
  criteria: {},
};
