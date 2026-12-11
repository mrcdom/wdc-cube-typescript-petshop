/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `stock` (resource `/stock`): the stock level of each product in each unit, the movements (in, out,
 * adjustment), the inventory and the subject's errors.
 */
import { restError, RestErrors } from '../rest_error';

/** Stock status of a product (in the unit or summed). */
export type StockStatus = 'ok' | 'low' | 'out_of_stock';

/** Stock level of a product in a unit. */
export interface StockLevel {
  productId: number;
  unitId: number;
  quantity: number;
  minimum: number;
  batch: string;
  expires: string | null;
}

/** Stock movement. */
export interface StockMovement {
  id: number;
  productId: number;
  unitId: number;
  kind: 'in' | 'out' | 'adjustment';
  quantity: number;
  at: string;
  userId: number;
}

/** Movement kind. */
export type MovementKind = StockMovement['kind'];

/** The unit's stock row, with the product data. */
export interface StockRow extends StockLevel {
  sku: string;
  productName: string;
  categoryId: number;
  categoryName: string;
  supplierId: number;
  supplierName: string;
  /** Cents. */
  cost: number;
  /** Cents. */
  price: number;
  /** Tied-up value (quantity × cost), in cents. */
  value: number;
  status: StockStatus;
}

/** What can be changed in a product's stock level in a unit (absent fields stay as they are). */
export interface StockLevelChanges {
  minimum?: number;
  batch?: string;
  /** Expiry (ISO date) or `null` (none). */
  expires?: string | null;
}

/** The subject's errors (field validation errors are the generic `RestErrors.Validation`). */
export const StockErrors = {
  /** The product has no stock level in the unit. */
  NotFound: restError(404, 'not_found', 'stock.not_found', 'no stock of the product in the unit'),
  /** The outflow would leave the stock negative. */
  Short: restError(409, 'conflict', 'stock.short', 'insufficient stock'),
  /** Movement with zero quantity. */
  QuantityZero: restError(422, 'validation', 'stock.quantity_zero', 'zero quantity'),
  /** Inventory count of a product without a stock level in the unit. */
  NoStock: restError(422, 'validation', 'stock.no_stock', 'product without stock in the unit'),
  /** Invalid field: generic. */
  Invalid: RestErrors.Validation,
} as const;
