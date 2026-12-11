/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `stock_movements`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const stock_movements: CollectionDef = {
  fields: ['id:id', 'productId:ref', 'unitId:ref', 'kind:text', 'quantity:int', 'at:ts', 'userId:ref'],
  criteria: { movementId: 'id', productId: 'productId', unitId: 'unitId', kind: 'kind', at: 'at' },
};
