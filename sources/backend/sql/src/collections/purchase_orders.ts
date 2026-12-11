/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O mapeamento da coleção `purchase_orders`: os campos do registro e os critérios.
 */
import type { CollectionDef } from './collection-def';

export const purchase_orders: CollectionDef = {
  fields: ['id:id', 'supplierId:ref', 'unitId:ref', 'status:text', 'items:json', 'createdAt:ts'],
  criteria: { orderId: 'id', supplierId: 'supplierId', unitId: 'unitId', status: 'status', createdAt: 'createdAt' },
};
