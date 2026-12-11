/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `products` collection: the record fields and the criteria.
 */
import type { CollectionDef } from './collection-def';

export const products: CollectionDef = {
  fields: ['id:id', 'sku:text', 'ean:text', 'name:text', 'line:text?', 'categoryId:ref', 'tags:json', 'price:int', 'cost:int', 'supplierId:ref', 'active:bool'],
  criteria: { productId: 'id', categoryId: 'categoryId', supplierId: 'supplierId', sku: 'sku', ean: 'ean', name: 'name', active: 'active' },
};
