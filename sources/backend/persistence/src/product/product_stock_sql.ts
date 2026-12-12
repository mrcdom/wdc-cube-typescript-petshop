/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' derived stock as SQL expressions, of one unit or of every unit (the query's ambient `stockUnitId`).
 * The same rule as the memory backend and as the levels' status (out of stock at zero or below, low under the
 * minimum). Nothing is aggregated when reading:
 *
 * - Of one unit: the product has at most one level there (the key is product × unit), joined on demand by its key
 *   (`UNIT_LEVEL`); none counts as 0.
 * - Of every unit: the totals stored on the product (`stock_total`, `minimum_total`), kept by the levels' writes
 *   (`StockLevelRepositoryImpl`).
 */
import { and, JsonJoin, sql, type Field, type QueryContext } from 'wdc-persistence-sql';
import { EN_STOCK_LEVEL } from '../stock_level/en_stock_level';
import type { EnProduct } from './en_product';

/** The product's level in the criteria's unit (the query's ambient), by its key; the join finds none without one. */
export const UNIT_LEVEL = new JsonJoin('stock', (t: EnProduct, ctx, alias) => {
  const l = EN_STOCK_LEVEL.as(alias);
  return { table: l, on: and(l.PRODUCT_ID.eq(t.ID), l.UNIT_ID.eq(ctx.ambient.stockUnitId as number)) };
});

/** The quantity and the minimum: of the unit's level (0 without one) or the stored totals of every unit. */
function stockOf(t: EnProduct, ctx: QueryContext): { quantity: Field<number>; minimum: Field<number> } {
  if (ctx.ambient.stockUnitId === undefined) return { quantity: t.STOCK_TOTAL, minimum: t.MINIMUM_TOTAL };
  const l = ctx.join(t, UNIT_LEVEL);
  return { quantity: sql<number>`coalesce(${l.QUANTITY}, 0)`, minimum: sql<number>`coalesce(${l.MINIMUM}, 0)` };
}

/** The product's stock (of the criteria's unit; none: every unit). */
export function stockQuantity(t: EnProduct, ctx: QueryContext): Field<number> {
  return stockOf(t, ctx).quantity;
}

/** The product's minimum (of the criteria's unit; none: every unit). */
export function stockMinimum(t: EnProduct, ctx: QueryContext): Field<number> {
  return stockOf(t, ctx).minimum;
}

/** The status of the product's stock (`out_of_stock`, `low`, `ok`). */
export function stockStatus(t: EnProduct, ctx: QueryContext): Field<string> {
  const { quantity, minimum } = stockOf(t, ctx);
  return sql<string>`CASE WHEN ${quantity} <= 0 THEN 'out_of_stock' WHEN ${quantity} < ${minimum} THEN 'low' ELSE 'ok' END`;
}
