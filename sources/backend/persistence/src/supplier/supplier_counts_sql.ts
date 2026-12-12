/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The supplier's derived counts as SQL expressions (the projected `productCount` and `openOrderCount`): per-supplier
 * subqueries over the indexes `products_supplier` and `purchase_orders_supplier`. The products are a subject not
 * converted yet: the subquery names its table directly.
 */
import { sql, type Field } from 'wdc-persistence-sql';
import type { EnSupplier } from './en_supplier';

/** How many products the supplier in row `t` supplies. */
export function productCountExpr(t: EnSupplier): Field<number> {
  return sql<number>`(SELECT count(*) FROM products product_count_p WHERE product_count_p.supplier_id = ${t.ID})`;
}

/** How many purchase orders of the supplier in row `t` are not received yet. */
export function openOrderCountExpr(t: EnSupplier): Field<number> {
  return sql<number>`(SELECT count(*) FROM purchase_orders open_count_o WHERE open_count_o.supplier_id = ${t.ID} AND open_count_o.status <> 'received')`;
}
