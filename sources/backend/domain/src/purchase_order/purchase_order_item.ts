/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product } from '../product/product';
import type { PurchaseOrder } from './purchase_order';

/**
 * An item of a purchase order (child of `PurchaseOrder`, owned: written with the order).
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class PurchaseOrderItem {
  declare order?: PurchaseOrder;
  /** Position in the list, from 1. */
  declare position?: number;
  /** The product (no foreign key: a deleted product leaves the item pointing to no row). */
  declare product?: Product;
  declare quantity?: number;
  /** Unit cost, in cents. */
  declare cost?: number;
}
