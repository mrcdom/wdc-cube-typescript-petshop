/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `sales` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `sales` table (sequence, table, indexes). */
export const sales: readonly string[] = [
  ...seq('sales'),
  `CREATE TABLE sales (
    ${idColumn('sales')},
    unit_id bigint NOT NULL REFERENCES units (id),
    cash_id bigint REFERENCES cash_registers (id),
    seller_id bigint NOT NULL,
    customer_id bigint REFERENCES customers (id),
    status text ${C} NOT NULL,
    items jsonb NOT NULL,
    payments jsonb NOT NULL,
    total integer NOT NULL,
    at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX sales_unit_at ON sales (unit_id, at)`,
  `CREATE INDEX sales_at ON sales (at)`,
  `CREATE INDEX sales_cash ON sales (cash_id)`,
  `CREATE INDEX sales_customer ON sales (customer_id)`,
  `CREATE INDEX sales_status ON sales (status)`,
];
