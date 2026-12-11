/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** The product items of one unit's sales, per product (`SaleRepository.productTotals`). */
export interface SaleProductTotals {
  unitId: number;
  productId: number;
  /** How many item lines. */
  lines: number;
  /** Σ quantity. */
  quantity: number;
  /** Σ (price × quantity − discount). */
  revenue: number;
  /**
   * The first line of the product in the unit (the smallest sale key, then the item's position): lets the caller keep
   * the order in which the products first appear, as when it read the sales in key order.
   */
  firstSaleId: number;
  firstPosition: number;
}
