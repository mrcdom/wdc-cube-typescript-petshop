/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stock table: rows ready for the grid (raw numbers for adding up and grouping, texts for
 * reading) and the totals.
 */
import { formatDate } from '../../../../domain/index';
import { STOCK_STATUS_LABELS } from '../products/catalog-format';
import type { StockStatus } from '../products/products.types';
import type { StockRow } from './stock.types';

/** Stock grid row. */
export interface StockGridRow {
  productId: number;
  sku: string;
  productName: string;
  categoryName: string;
  supplierName: string;
  quantity: number;
  minimum: number;
  /** How much is missing to reach the minimum (0 if up to date). */
  shortage: number;
  status: StockStatus;
  statusLabel: string;
  /** Tied-up value in reais (the grid adds it up and formats it as currency). */
  value: number;
  /** Unit cost in reais. */
  cost: number;
  batch: string;
  expires: string;
}

/** The grid row for a stock level. */
export function stockGridRow(row: StockRow): StockGridRow {
  return {
    productId: row.productId,
    sku: row.sku,
    productName: row.productName,
    categoryName: row.categoryName,
    supplierName: row.supplierName,
    quantity: row.quantity,
    minimum: row.minimum,
    shortage: Math.max(0, row.minimum - row.quantity),
    status: row.status,
    statusLabel: STOCK_STATUS_LABELS[row.status],
    value: row.value / 100,
    cost: row.cost / 100,
    batch: row.batch,
    expires: formatDate(row.expires),
  };
}
