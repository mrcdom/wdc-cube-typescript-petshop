/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `produtos`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const produtos: CollectionDef = {
  fields: [
    'id:id', 'sku:text', 'ean:text', 'name:text', 'line:text?', 'categoryId:ref', 'tags:json', 'price:int', 'cost:int', 'supplierId:ref',
    'active:bool',
  ],
  criteria: { productId: 'id', categoryId: 'categoryId', supplierId: 'supplierId', sku: 'sku', ean: 'ean', name: 'name', active: 'active' },
};
