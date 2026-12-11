/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os critérios da coleção `stock_levels` sobre a tabela em memória.
 */
import type { QueryMapping, Row } from './query-mapping';

export const stock_levels: QueryMapping<'stock_levels'> = () => (b) =>
  b
    .addCriterion('productId', (r: Row<'stock_levels'>) => r.productId)
    .addCriterion('unitId', (r: Row<'stock_levels'>) => r.unitId)
    .addCriterion('quantity', (r: Row<'stock_levels'>) => r.quantity);
