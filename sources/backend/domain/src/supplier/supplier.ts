/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Product } from '../product/product';
import type { PurchaseOrder } from '../purchase_order/purchase_order';
import type { SupplierContact } from './supplier_contact';

/**
 * A supplier.
 *
 * A bean of the framework pattern: every field optional. In a fetch, the fields the projection asked for are
 * filled; in a projection, a field with a value (`ProjectionValues`) is asked for. A relation is a nested bean
 * (the foreign key is its `id`) or a list of beans.
 */
export class Supplier {
  declare id?: number;
  declare name?: string;
  /** Digits only. */
  declare cnpj?: string;
  /** Contacts, in order (child table `supplier_contacts`). */
  declare contacts?: SupplierContact[];
  declare leadDays?: number;
  /** The products it supplies (`products.supplier_id`). */
  declare products?: Product[];
  /** Its purchase orders (`purchase_orders.supplier_id`). */
  declare orders?: PurchaseOrder[];
  /** Derived, read-only: how many products it supplies. */
  declare productCount?: number;
  /** Derived, read-only: how many of its purchase orders are not received yet. */
  declare openOrderCount?: number;
}
