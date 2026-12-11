/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' derived stock as SQL expressions (the projected `stock` and `minimum`, the `stockStatus` and `alert`
 * criteria and the ordering by `stock`): per-product subqueries over the stock levels (the key's index), of one unit
 * or of every unit. The same rule as the memory backend and as the levels' status (out of stock at zero or below, low
 * under the minimum).
 */
import { and, select, sql, type Field } from 'wdc-framework-sql';
import { EN_STOCK_LEVEL, type EnStockLevel } from '../stock_level/en_stock_level';
import type { EnProduct } from './en_product';

/** The product's levels (of the unit; none: every unit), as the `FROM ... WHERE` of a subquery's select. */
function levelsOf(t: EnProduct, unitId: number | undefined, read: (l: EnStockLevel) => Field<unknown>): Field<never> {
  const l = EN_STOCK_LEVEL.as(`${t.qualifier}_sl`);
  return sql<never>`(${select(read(l))
    .from(l)
    .where(and(l.PRODUCT_ID.eq(t.ID), unitId === undefined ? null : l.UNIT_ID.eq(unitId)))})`;
}

/** The sum of the quantities of the product's levels (0 without levels). */
export function stockQuantityExpr(t: EnProduct, unitId: number | undefined): Field<number> {
  return levelsOf(t, unitId, (l) => sql`coalesce(sum(${l.QUANTITY}), 0)::int`);
}

/** The sum of the minimums of the product's levels (0 without levels). */
export function stockMinimumExpr(t: EnProduct, unitId: number | undefined): Field<number> {
  return levelsOf(t, unitId, (l) => sql`coalesce(sum(${l.MINIMUM}), 0)::int`);
}

/** The status of the product's stock (`out_of_stock`, `low`, `ok`), over the sums. */
export function stockStatusExpr(t: EnProduct, unitId: number | undefined): Field<string> {
  return levelsOf(
    t,
    unitId,
    (l) => sql`CASE WHEN coalesce(sum(${l.QUANTITY}), 0) <= 0 THEN 'out_of_stock' WHEN sum(${l.QUANTITY}) < sum(${l.MINIMUM}) THEN 'low' ELSE 'ok' END`,
  ) as Field<string>;
}
