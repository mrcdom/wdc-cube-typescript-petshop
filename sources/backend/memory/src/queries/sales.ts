/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `sales` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const sales: QueryMapping<'sales'> = () => (b) =>
  b
    .addCriterion('saleId', (r: Row<'sales'>) => r.id)
    .addCriterion('unitId', (r: Row<'sales'>) => r.unitId)
    .addCriterion('cashId', (r: Row<'sales'>) => r.cashId)
    .addCriterion('sellerId', (r: Row<'sales'>) => r.sellerId)
    .addCriterion('customerId', (r: Row<'sales'>) => r.customerId)
    .addCriterion('status', (r: Row<'sales'>) => r.status)
    .addCriterion('at', (r: Row<'sales'>) => r.at);
