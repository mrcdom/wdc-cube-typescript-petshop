/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `stock_movements` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `stock_movements` table (sequence, table, indexes). */
export const stock_movements: readonly string[] = [
  ...seq('stock_movements'),
  `CREATE TABLE stock_movements (
    ${idColumn('stock_movements')},
    product_id bigint NOT NULL,
    unit_id bigint NOT NULL REFERENCES units (id),
    kind text ${C} NOT NULL,
    quantity integer NOT NULL,
    at timestamp(0) NOT NULL,
    user_id bigint NOT NULL
  )`,
  `CREATE INDEX stock_movements_product ON stock_movements (product_id)`,
  `CREATE INDEX stock_movements_unit_at ON stock_movements (unit_id, at)`,
];
