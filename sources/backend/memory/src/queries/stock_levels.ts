/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `stock_levels` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const stock_levels: QueryMapping<'stock_levels'> = () => (b) =>
  b
    .addCriterion('productId', (r: Row<'stock_levels'>) => r.productId)
    .addCriterion('unitId', (r: Row<'stock_levels'>) => r.unitId)
    .addCriterion('quantity', (r: Row<'stock_levels'>) => r.quantity);
