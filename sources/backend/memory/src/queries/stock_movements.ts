/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `stock_movements` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const stock_movements: QueryMapping<'stock_movements'> = () => (b) =>
  b
    .addCriterion('movementId', (r: Row<'stock_movements'>) => r.id)
    .addCriterion('productId', (r: Row<'stock_movements'>) => r.productId)
    .addCriterion('unitId', (r: Row<'stock_movements'>) => r.unitId)
    .addCriterion('kind', (r: Row<'stock_movements'>) => r.kind)
    .addCriterion('at', (r: Row<'stock_movements'>) => r.at);
