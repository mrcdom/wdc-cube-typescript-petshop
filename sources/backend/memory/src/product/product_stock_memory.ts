/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' derived stock in memory (the projected `stock` and `minimum`, the `stockStatus` and `alert` criteria
 * and the ordering by `stock`): the sums of the stock levels, of one unit or of every unit, cached per version of the
 * levels' table. The same rule as SQL's expressions and as the levels' status (out of stock at zero or below, low
 * under the minimum).
 */
import type { StockStatus } from 'petshop-shared-api';
import type { MemoryQueryContext } from 'wdc-persistence-memory';
import type { StoredRow, Tables } from '../tables';

/** A product's sums. */
export interface StockSums {
  readonly quantity: number;
  readonly minimum: number;
}

const NONE: StockSums = { quantity: 0, minimum: 0 };

/** The sums per product, per unit (`all`: every unit), cached per version of the levels. */
const cache = new WeakMap<Tables, { version: number; byUnit: Map<number | 'all', Map<number, StockSums>> }>();

function sumsIn(tables: Tables, unitId: number | undefined): Map<number, StockSums> {
  const levels = tables.stock_levels;
  let entry = cache.get(tables);
  if (entry?.version !== levels.version) cache.set(tables, (entry = { version: levels.version, byUnit: new Map() }));
  const key = unitId ?? 'all';
  let sums = entry.byUnit.get(key);
  if (!sums) {
    const totals = new Map<number, { quantity: number; minimum: number }>();
    for (const level of levels.rows()) {
      if (unitId !== undefined && level.unitId !== unitId) continue;
      const sum = totals.get(level.productId);
      if (sum) {
        sum.quantity += level.quantity;
        sum.minimum += level.minimum;
      } else totals.set(level.productId, { quantity: level.quantity, minimum: level.minimum });
    }
    entry.byUnit.set(key, (sums = totals));
  }
  return sums;
}

/** Each product's sums over the levels of the query's unit (`ctx.ambient.stockUnitId`; none: every unit). */
export function stockSums(ctx: MemoryQueryContext): (row: StoredRow<'products'>) => StockSums {
  const sums = sumsIn(ctx.ambient.db.tables, ctx.ambient.stockUnitId);
  return (row) => sums.get(row.id) ?? NONE;
}

/** The product's sums over the levels of the query's unit. */
export function stockOf(row: StoredRow<'products'>, ctx: MemoryQueryContext): StockSums {
  return stockSums(ctx)(row);
}

/** The status of a product's stock (the levels' rule over the sums). */
export function stockStatus({ quantity, minimum }: StockSums): StockStatus {
  return quantity <= 0 ? 'out_of_stock' : quantity < minimum ? 'low' : 'ok';
}
