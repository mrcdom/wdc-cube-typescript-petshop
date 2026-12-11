/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The mapping of the `products` collection: the record fields (the seed loading's layout) and the stored sort keys and
 * search texts of the name (in each language), the SKU and the EAN.
 */
import type { CollectionDef } from './collection-def';

export const products: CollectionDef = {
  fields: ['id:id', 'sku:text', 'ean:text', 'name:text', 'line:text?', 'categoryId:ref', 'tags:json', 'price:int', 'cost:int', 'supplierId:ref', 'active:bool'],
  collated: { name: ['sort', 'search'], sku: ['sort', 'search'], ean: ['search'] },
};
