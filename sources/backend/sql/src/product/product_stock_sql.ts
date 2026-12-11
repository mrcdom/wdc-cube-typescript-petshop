/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' derived stock as SQL expressions, of one unit or of every unit (the query's ambient `stockUnitId`).
 * The same rule as the memory backend and as the levels' status (out of stock at zero or below, low under the
 * minimum).
 *
 * - The projected `stock` and `minimum` (the few rows of a page): per-product subqueries over the levels (the key's
 *   index).
 * - The `stockStatus` and `alert` criteria and the ordering by `stock` (every product the query filters or orders):
 *   the levels' sums aggregated once, a derived table joined on demand (`STOCK_SUMS`), instead of one subquery per
 *   product.
 */
import { and, Column, DerivedTable, JsonJoin, select, sql, type Field, type QueryContext } from 'wdc-framework-sql';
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

/** The levels' sums per product: `(SELECT product_id, sum(quantity) quantity, sum(minimum) minimum ... GROUP BY product_id)`. */
export class StockSums extends DerivedTable {
  readonly PRODUCT_ID = new Column<number>(this, 'product_id');
  /** `NULL` for a product without levels (the join finds no row). */
  readonly QUANTITY = new Column<number | null>(this, 'quantity');
  readonly MINIMUM = new Column<number | null>(this, 'minimum');
}

/** The product's sums, of the criteria's unit (the query's ambient; none: every unit), aggregated once per query. */
export const STOCK_SUMS = new JsonJoin('stock', (t: EnProduct, ctx, alias) => {
  const l = EN_STOCK_LEVEL.as(`${alias}_sl`);
  const unitId = ctx.ambient.stockUnitId;
  const sums = new StockSums(
    select(l.PRODUCT_ID.as('product_id'), sql`sum(${l.QUANTITY})`.as('quantity'), sql`sum(${l.MINIMUM})`.as('minimum'))
      .from(l)
      .where(unitId === undefined ? null : l.UNIT_ID.eq(unitId))
      .groupBy(l.PRODUCT_ID),
    alias,
  );
  return { table: sums, on: sums.PRODUCT_ID.eq(t.ID) };
});

/** The sum of the quantities of the product's levels (0 without levels), through the joined sums. */
export function stockQuantityJoined(t: EnProduct, ctx: QueryContext): Field<number> {
  return sql<number>`coalesce(${ctx.join(t, STOCK_SUMS).QUANTITY}, 0)`;
}

/** The status of the product's stock (`out_of_stock`, `low`, `ok`), over the joined sums. */
export function stockStatusJoined(t: EnProduct, ctx: QueryContext): Field<string> {
  const s = ctx.join(t, STOCK_SUMS);
  return sql<string>`CASE WHEN coalesce(${s.QUANTITY}, 0) <= 0 THEN 'out_of_stock' WHEN ${s.QUANTITY} < ${s.MINIMUM} THEN 'low' ELSE 'ok' END`;
}
