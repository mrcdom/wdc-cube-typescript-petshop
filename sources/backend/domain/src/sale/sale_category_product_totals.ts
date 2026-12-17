/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** A product's items within its top category (`PetshopAnalytics.topProductsByCategory`). */
export interface SaleCategoryProductTotals {
  /** The top category (`categoryRoots`) of the product. */
  categoryId: number;
  productId: number;
  /** Σ quantity. */
  quantity: number;
  /** Σ (price × quantity − discount). */
  revenue: number;
}
