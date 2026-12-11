/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `stock_levels` table.
 */
import { C } from './sql-helpers';

/** The statements of the `stock_levels` table (sequence, table, indexes). */
export const stock_levels: readonly string[] = [
  `CREATE TABLE stock_levels (
    product_id bigint NOT NULL REFERENCES products (id),
    unit_id bigint NOT NULL REFERENCES units (id),
    quantity integer NOT NULL,
    minimum integer NOT NULL,
    batch text ${C} NOT NULL,
    expires date,
    PRIMARY KEY (product_id, unit_id)
  )`,
  `CREATE INDEX stock_levels_unit ON stock_levels (unit_id)`,
];
