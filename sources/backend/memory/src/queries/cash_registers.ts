/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The criteria of the `cash_registers` collection over the in-memory table.
 */
import type { QueryMapping, Row } from './query-mapping';

export const cash_registers: QueryMapping<'cash_registers'> = () => (b) =>
  b
    .addCriterion('cashId', (r: Row<'cash_registers'>) => r.id)
    .addCriterion('unitId', (r: Row<'cash_registers'>) => r.unitId)
    .addCriterion('date', (r: Row<'cash_registers'>) => r.date);
