/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { StockStatus } from 'petshop-shared-api';

/**
 * A product's stock in one unit, an element of the document's nested `levels`: one per unit, a unit without a level
 * read as 0, 0, `out_of_stock` (as SQL reads the missing level: `coalesce(quantity, 0)`). The quantity orders the list;
 * the status and the alert filter it. The minimum is not kept: only the status reads it, and the row comes from SQL.
 */
export interface ProductLevel {
  unitId?: number;
  quantity?: number;
  /** The rule of the stock levels over the quantity and the minimum (`stockStatusOf`). */
  status?: StockStatus;
  /** Whether the status is not `ok`. */
  alert?: boolean;
}

/** The status of a stock: out of stock at zero or below, low under the minimum (the SQL `CASE` of `product_stock_sql`). */
export function stockStatusOf(quantity: number, minimum: number): StockStatus {
  return quantity <= 0 ? 'out_of_stock' : quantity < minimum ? 'low' : 'ok';
}
