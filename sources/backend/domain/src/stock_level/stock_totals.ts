/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
/**
 * The sums of a product's stock levels (in the units the criteria picked): what the catalog's rows and the stock
 * value report read (`StockLevelRepository.totalsByProduct`).
 */
export interface StockTotals {
  productId: number;
  /** Σ quantity (may be negative). */
  quantity: number;
  /** Σ minimum. */
  minimum: number;
  /** Σ max(0, quantity): the stock that holds value. */
  positive: number;
}
