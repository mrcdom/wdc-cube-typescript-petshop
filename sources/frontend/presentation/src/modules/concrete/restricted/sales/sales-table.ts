/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Columns of the sales list: the sortable list (beside the columns, rule 10), the row for the
 * grid and the export CSV (content built here, testable without a browser; saving belongs to the platform).
 */
import { formatDateTime, formatMoney, type SortTerm } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { describeMethods, SALE_STATUS_LABELS, type SaleStatus } from './sales.vocab';
import type { SaleSummary } from './sales.types';

/** Fields the list sorts (the API names, which are also the grid column ids). */
export const SALES_SORTABLE = ['id', 'at', 'customerName', 'sellerName', 'itemCount', 'status', 'total'] as const;

/** The default order (stays out of the address). */
export const DEFAULT_SALES_SORT: readonly SortTerm[] = [{ field: 'at', desc: true }];

/** Rows per page of the list. */
export const SALES_PAGE_SIZE = 25;

/** Sales grid row: the raw number and the display text. */
export interface SaleLine {
  /** Sale number (also the row id). */
  readonly id: number;
  /** ISO date and time. */
  readonly at: string;
  readonly atLabel: string;
  readonly customerName: string;
  readonly sellerName: string;
  readonly itemCount: number;
  readonly methodsLabel: string;
  readonly status: SaleStatus;
  readonly statusLabel: string;
  /** Cents. */
  readonly total: number;
  readonly totalLabel: string;
}

/** The grid row for a sale. */
export function saleLineOf(sale: SaleSummary): SaleLine {
  const installments = Math.max(1, ...sale.payments.map((payment) => payment.installments));
  return {
    id: sale.id,
    at: sale.at,
    atLabel: formatDateTime(sale.at),
    customerName: sale.customerName || '—',
    sellerName: sale.sellerName,
    itemCount: sale.itemCount,
    methodsLabel: describeMethods(sale.methods, installments),
    status: sale.status,
    statusLabel: SALE_STATUS_LABELS[sale.status],
    total: sale.total,
    totalLabel: formatMoney(sale.total),
  };
}

/** CSV separator (Excel in Portuguese expects a semicolon). */
const SEPARATOR = ';';

/** Amount in reais with a decimal comma, without a thousands separator ("1234,50"), for spreadsheets. */
function csvMoney(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}

function csvField(value: string | number): string {
  const text = String(value);
  return /[;"\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * The sales CSV: header, one line per sale (raw values: readable ISO date, amount in reais),
 * with a BOM so Excel recognizes UTF-8 and `\r\n` line breaks.
 */
export function salesCsv(sales: readonly SaleSummary[]): string {
  const header = (['number', 'date', 'unit', 'seller', 'customer', 'items', 'methods', 'status', 'total'] as const).map((column) => t(`sales.csv.${column}`));
  const lines = sales.map((sale) => {
    const line = saleLineOf(sale);
    return [
      sale.id,
      sale.at.replace('T', ' '),
      sale.unitName,
      sale.sellerName,
      sale.customerName,
      sale.itemCount,
      line.methodsLabel,
      line.statusLabel,
      csvMoney(sale.total),
    ];
  });
  return `﻿${[header, ...lines].map((fields) => fields.map(csvField).join(SEPARATOR)).join('\r\n')}\r\n`;
}
