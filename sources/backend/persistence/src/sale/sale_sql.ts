/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sales' derived values as SQL expressions: the item count of a sale (the mapping's `itemCount`) and the top
 * category of a product's category (the aggregates by category).
 */
import { inline, sql, type Field } from 'wdc-persistence-sql';
import type { EnSale } from './en_sale';

/**
 * The top category of a product's category (`roots`), as one expression: `CASE category WHEN … THEN … END` with the
 * keys inline (tens of categories); `NULL` for a category `roots` does not have.
 */
export function rootOf(category: Field<unknown>, roots: ReadonlyMap<number, number>): Field<unknown> {
  if (roots.size === 0) return inline('NULL::bigint');
  const whens = [...roots].map(([id, root]) => `WHEN ${Math.trunc(id)} THEN ${Math.trunc(root)}`).join(' ');
  return sql`(CASE ${category} ${inline(whens)} END)::bigint`;
}

/** The sum of the quantities of the sale in row `t` (primary key of `sale_items`). */
export function itemCountExpr(t: EnSale): Field<number> {
  return sql<number>`(SELECT COALESCE(sum(item_count_i.quantity), 0)::int FROM sale_items item_count_i WHERE item_count_i.sale_id = ${t.ID})`;
}
