/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `products` table.
 */
import { C, seq, idColumn } from './sql-helpers';

/** The statements of the `products` table (sequence, table, indexes). */
export const products: readonly string[] = [
  ...seq('products'),
  `CREATE TABLE products (
    ${idColumn('products')},
    sku text ${C} NOT NULL,
    ean text ${C} NOT NULL,
    name text ${C} NOT NULL,
    name_pt text ${C},
    name_it text ${C},
    line text ${C},
    line_pt text ${C},
    line_it text ${C},
    category_id bigint NOT NULL REFERENCES categories (id),
    tags jsonb NOT NULL,
    price integer NOT NULL,
    cost integer NOT NULL,
    supplier_id bigint NOT NULL REFERENCES suppliers (id),
    active boolean NOT NULL
  )`,
  `CREATE INDEX products_category ON products (category_id)`,
  `CREATE INDEX products_supplier ON products (supplier_id)`,
  `CREATE INDEX products_sku ON products (sku)`,
  `CREATE INDEX products_ean ON products (ean)`,
];
