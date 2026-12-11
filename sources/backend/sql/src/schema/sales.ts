/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `sales` table and its child tables `sale_items` and `sale_payments`.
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
    total integer NOT NULL,
    at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX sales_unit_at ON sales (unit_id, at)`,
  `CREATE INDEX sales_at ON sales (at)`,
  `CREATE INDEX sales_cash ON sales (cash_id)`,
  `CREATE INDEX sales_customer ON sales (customer_id)`,
  `CREATE INDEX sales_status ON sales (status)`,
  `CREATE TABLE sale_items (
    sale_id bigint NOT NULL REFERENCES sales (id),
    pos integer NOT NULL,
    kind text ${C} NOT NULL,
    ref_id bigint NOT NULL,
    quantity integer NOT NULL,
    price integer NOT NULL,
    discount integer NOT NULL,
    PRIMARY KEY (sale_id, pos)
  )`,
  `CREATE INDEX sale_items_ref ON sale_items (kind, ref_id)`,
  `CREATE TABLE sale_payments (
    sale_id bigint NOT NULL REFERENCES sales (id),
    pos integer NOT NULL,
    method text ${C} NOT NULL,
    amount integer NOT NULL,
    installments integer NOT NULL,
    PRIMARY KEY (sale_id, pos)
  )`,
];
