/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `pedidos` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const pedidos: QueryMapping<'pedidos'> = () => (b) =>
  b
    .addCriterion('orderId', (r: Row<'pedidos'>) => r.id)
    .addCriterion('supplierId', (r: Row<'pedidos'>) => r.supplierId)
    .addCriterion('unitId', (r: Row<'pedidos'>) => r.unitId)
    .addCriterion('status', (r: Row<'pedidos'>) => r.status)
    .addCriterion('createdAt', (r: Row<'pedidos'>) => r.createdAt);
