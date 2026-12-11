/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `purchase_orders` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const purchase_orders: QueryMapping<'purchase_orders'> = () => (b) =>
  b
    .addCriterion('orderId', (r: Row<'purchase_orders'>) => r.id)
    .addCriterion('supplierId', (r: Row<'purchase_orders'>) => r.supplierId)
    .addCriterion('unitId', (r: Row<'purchase_orders'>) => r.unitId)
    .addCriterion('status', (r: Row<'purchase_orders'>) => r.status)
    .addCriterion('createdAt', (r: Row<'purchase_orders'>) => r.createdAt);
