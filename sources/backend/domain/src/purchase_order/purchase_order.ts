/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Supplier } from '../supplier/supplier';
import type { Unit } from '../unit/unit';
import type { PurchaseOrderItem } from './purchase_order_item';

/**
 * A purchase order to a supplier.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class PurchaseOrder {
  declare id?: number;
  declare supplier?: Supplier;
  declare unit?: Unit;
  declare status?: 'draft' | 'sent' | 'received';
  /** Items, in order (child table `purchase_order_items`). */
  declare items?: PurchaseOrderItem[];
  /** `YYYY-MM-DDTHH:MM`. */
  declare createdAt?: string;
}
