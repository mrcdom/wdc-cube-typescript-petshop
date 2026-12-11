/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A tabela do estoque: linhas prontas para a grade (números crus para somar e agrupar, textos para
 * ler) e os totais.
 */
import { formatDate } from '../../../../domain/index';
import { STOCK_STATUS_LABELS } from '../products/catalog-format';
import type { StockStatus } from '../products/products.types';
import type { StockRow } from './stock.types';

/** Linha da grade de estoque. */
export interface StockGridRow {
  productId: number;
  sku: string;
  productName: string;
  categoryName: string;
  supplierName: string;
  quantity: number;
  minimum: number;
  /** Quanto falta para o mínimo (0 se em dia). */
  shortage: number;
  status: StockStatus;
  statusLabel: string;
  /** Valor imobilizado em reais (a grade soma e formata como moeda). */
  value: number;
  /** Custo unitário em reais. */
  cost: number;
  batch: string;
  expires: string;
}

/** A linha da grade para um nível de estoque. */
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
