/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** The product items of the sales whose product is under one top category (`PetshopAnalytics.saleCategoryTotals`). */
export interface SaleCategoryTotals {
  /** The top category (`categoryRoots`) of the products. */
  categoryId: number;
  /** How many item lines. */
  lines: number;
  /** Σ quantity. */
  quantity: number;
  /** Σ (price × quantity − discount). */
  revenue: number;
  /** How many different customers bought them (anonymous sales aside). */
  customers: number;
}
