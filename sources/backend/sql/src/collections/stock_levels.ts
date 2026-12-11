/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `stock_levels`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const stock_levels: CollectionDef = {
  fields: ['productId:ref', 'unitId:ref', 'quantity:int', 'minimum:int', 'batch:text', 'expires:date'],
  keys: ['productId', 'unitId'],
  criteria: { productId: 'productId', unitId: 'unitId', quantity: 'quantity' },
};
