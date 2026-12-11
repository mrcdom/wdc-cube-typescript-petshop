/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `suppliers` (resource `/suppliers`): the supplier, the purchase orders, the rows the API returns,
 * what gets saved and the subject's errors.
 */
import { restError, RestErrors } from '../rest_error';

/** The supplier list's sortable fields. */
export const SUPPLIER_SORT_FIELDS = ['id', 'name', 'cnpj', 'leadDays', 'productCount', 'openOrders'] as const;

/** Supplier. */
export interface Supplier {
  id: number;
  name: string;
  cnpj: string;
  contacts: { name: string; phone: string; email: string }[];
  leadDays: number;
}

/** Purchase order. */
export interface PurchaseOrder {
  id: number;
  supplierId: number;
  unitId: number;
  status: 'draft' | 'sent' | 'received';
  items: { productId: number; quantity: number; cost: number }[];
  createdAt: string;
}

/** Status of an order. */
export type OrderStatus = PurchaseOrder['status'];

/** Order item as saved. */
export type OrderItemDraft = PurchaseOrder['items'][number];

/** Supplier in the list: with the count of products and of open orders. */
export interface SupplierRow extends Supplier {
  productCount: number;
  openOrders: number;
}

/** Fields of a new (or changed) supplier. */
export type SupplierDraft = Omit<Supplier, 'id'>;

/** Order item as the API returns it (with the product name). */
export interface OrderItemRow {
  productId: number;
  quantity: number;
  /** Unit cost, in cents. */
  cost: number;
  productName: string;
  sku: string;
}

/** Purchase order as the API returns it (with the total). */
export interface OrderRow extends Omit<PurchaseOrder, 'items'> {
  items: OrderItemRow[];
  /** Cents. */
  total: number;
}

/** The subject's errors (generic field validation errors are `RestErrors.Validation`). */
export const SupplierErrors = {
  /** The supplier does not exist. */
  NotFound: restError(404, 'not_found', 'suppliers.not_found', 'supplier does not exist'),
  /** CNPJ with wrong check digits. */
  CnpjInvalid: restError(422, 'validation', 'suppliers.cnpj_invalid', 'invalid CNPJ'),
  /** The CNPJ already belongs to another supplier. */
  CnpjTaken: restError(409, 'conflict', 'suppliers.cnpj_taken', 'CNPJ of another supplier'),
  /** The supplier has products or orders. */
  InUse: restError(409, 'conflict', 'suppliers.in_use', 'supplier with products or orders'),
  /** The order does not exist (or belongs to another supplier). */
  OrderNotFound: restError(404, 'not_found', 'suppliers.order_not_found', 'order does not exist'),
  /** Order item with a nonexistent product. */
  ProductMissing: restError(422, 'validation', 'suppliers.product_missing', 'product does not exist'),
  /** Order item with another supplier's product. */
  ProductNotOfSupplier: restError(422, 'validation', 'suppliers.product_not_of_supplier', 'product of another supplier'),
  /** The order's status only moves forward. */
  OrderBack: restError(409, 'conflict', 'suppliers.order_back', 'status going back'),
  /** The items only change in a draft. */
  OrderItems: restError(409, 'conflict', 'suppliers.order_items', 'items outside the draft'),
  /** Invalid field: generic. */
  Invalid: RestErrors.Validation,
} as const;
