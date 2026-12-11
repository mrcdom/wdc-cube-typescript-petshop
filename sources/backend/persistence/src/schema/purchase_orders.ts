/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Migration 1 (schema): the `purchase_orders` table and its child table `purchase_order_items` (the product without a
 * foreign key: a product deleted without sales leaves its past orders).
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
    created_at timestamp(0) NOT NULL
  )`,
  `CREATE INDEX purchase_orders_supplier ON purchase_orders (supplier_id)`,
  `CREATE INDEX purchase_orders_unit ON purchase_orders (unit_id)`,
  `CREATE TABLE purchase_order_items (
    order_id bigint NOT NULL REFERENCES purchase_orders (id),
    pos integer NOT NULL,
    product_id bigint NOT NULL,
    quantity integer NOT NULL,
    cost integer NOT NULL,
    PRIMARY KEY (order_id, pos)
  )`,
  `CREATE INDEX purchase_order_items_product ON purchase_order_items (product_id)`,
];
