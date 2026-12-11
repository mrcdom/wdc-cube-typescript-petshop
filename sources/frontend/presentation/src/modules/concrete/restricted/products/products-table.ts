/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products table: the columns the server sorts (the address's allowed list is born here,
 * together with the columns) and the assembly of the grid rows.
 */
import { formatMoney } from '../../../../domain/index';
import { formatQuantity, STOCK_STATUS_LABELS } from './catalog-format';
import type { ProductRow, StockStatus } from './products.types';

/** Fields the product grid sorts (the same names as the API). */
export const PRODUCT_SORT_FIELDS = ['sku', 'name', 'categoryName', 'price', 'cost', 'stock', 'supplierName', 'active'] as const;

/** Product grid row: raw data (for sorting and adding up) and ready texts. */
export interface ProductGridRow {
  id: number;
  sku: string;
  name: string;
  categoryName: string;
  /** "Alimentação › Ração para cães". */
  categoryPath: string;
  supplierName: string;
  /** Cents. */
  price: number;
  priceText: string;
  /** Cents. */
  cost: number;
  stock: number;
  stockText: string;
  stockStatus: StockStatus;
  stockStatusLabel: string;
  active: boolean;
  imageUrl: string;
  tags: string;
}

/** The grid row for a product. */
export function productGridRow(item: ProductRow, imageUrl: string): ProductGridRow {
  return {
    id: item.id,
    sku: item.sku,
    name: item.name,
    categoryName: item.categoryName,
    categoryPath: item.categoryPath.join(' › '),
    supplierName: item.supplierName,
    price: item.price,
    priceText: formatMoney(item.price),
    cost: item.cost,
    stock: item.stock,
    stockText: formatQuantity(item.stock),
    stockStatus: item.stockStatus,
    stockStatusLabel: STOCK_STATUS_LABELS[item.stockStatus],
    active: item.active,
    imageUrl,
    tags: item.tags.join(', '),
  };
}
