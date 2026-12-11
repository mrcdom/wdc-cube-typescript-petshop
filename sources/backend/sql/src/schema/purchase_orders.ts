/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `purchase_orders` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `purchase_orders` table (sequence, table, indexes). */
export const purchase_orders: readonly string[] = [
  ...seq('purchase_orders'),
  `CREATE TABLE purchase_orders (
    ${idColumn('purchase_orders')},
    supplier_id bigint NOT NULL REFERENCES suppliers (id),
    unit_id bigint NOT NULL REFERENCES units (id),
    status text ${C} NOT NULL,
    items jsonb NOT NULL,
    created_at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX purchase_orders_supplier ON purchase_orders (supplier_id)`,
  `CREATE INDEX purchase_orders_unit ON purchase_orders (unit_id)`,
];
