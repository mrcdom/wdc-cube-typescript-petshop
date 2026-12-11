/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** An item of a purchase order: a value inside the order's JSON (not a child table). */
export interface PurchaseOrderItem {
  productId: number;
  quantity: number;
  /** In cents. */
  cost: number;
}
