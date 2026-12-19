/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Vocabulary and display of catalog values, common to the area's screens (list, record, stock,
 * services, suppliers): stock status, money in the text field and the grids' query.
 */
import { I18n, t } from '../../../../i18n/i18n';
import { formatMoney, type NumberRange, type SortTerm } from '../../../../domain/index';
import type { StockStatus } from './products.types';

/** Stock filters the list accepts (the address carries the code). */
export const STOCK_FILTERS = ['ok', 'low', 'out_of_stock', 'alert'] as const;

/** Stock filter. */
export type StockFilter = (typeof STOCK_FILTERS)[number];

/** Name of each stock filter, for display. */
export const STOCK_FILTER_LABELS: Record<StockFilter, string> = {
  get ok() {
    return t('products.stockFilters.ok');
  },
  get low() {
    return t('products.stockFilters.low');
  },
  get out_of_stock() {
    return t('products.stockFilters.out_of_stock');
  },
  get alert() {
    return t('products.stockFilters.alert');
  },
};

/** Name of each stock status. */
export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  get ok() {
    return t('products.stockStatus.ok');
  },
  get low() {
    return t('products.stockStatus.low');
  },
  get out_of_stock() {
    return t('products.stockStatus.out_of_stock');
  },
};

/**
 * Cents as the value of a money field (`TextEdit` with currency type), which works with a decimal point
 * decimal: 1250 → `"12.50"`.
 */
export function centsToField(cents: number | null | undefined): string {
  return cents === null || cents === undefined ? '' : (cents / 100).toFixed(2);
}

/** The value of a money field in cents; empty or invalid, `undefined`. */
export function fieldToCents(text: string): number | undefined {
  const clean = text.trim().replace(/\s/g, '');
  if (!clean) return undefined;
  // the field gives a decimal point; pasted by hand, it may come as "1.234,50"
  const normalized = clean.includes(',') ? clean.replace(/\./g, '').replace(',', '.') : clean;
  const value = Number(normalized);
  return Number.isFinite(value) && value >= 0 ? Math.round(value * 100) : undefined;
}

/** Non-negative integer from a numeric field; empty or invalid, `undefined`. */
export function fieldToInt(text: string): number | undefined {
  const clean = text.trim();
  if (!/^-?\d{1,7}$/.test(clean)) return undefined;
  return Number(clean);
}

/** Margin over the price ("38,5%"), or empty without a price. */
export function formatMargin(price: number, cost: number): string {
  if (price <= 0) return '';
  const margin = ((price - cost) / price) * 100;
  return `${I18n.INSTANCE.number(margin, { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

/** Quantity with a thousands separator ("1.234"). */
export function formatQuantity(quantity: number): string {
  return I18n.INSTANCE.number(quantity);
}

/** Limits of the filter's price range, in reais. */
export const PRICE_BOUNDS: NumberRange = { min: 0, max: 600 };

/**
 * The filter's price range within the limits; the full range (or none, or one that falls entirely
 * outside the limits) is "no filter" (`undefined`).
 */
export function clampPrice(range: NumberRange | undefined): NumberRange | undefined {
  if (!range) return undefined;
  const min = Math.max(PRICE_BOUNDS.min, range.min);
  const max = Math.min(PRICE_BOUNDS.max, range.max);
  if (min > max || (min <= PRICE_BOUNDS.min && max >= PRICE_BOUNDS.max)) return undefined;
  return { min, max };
}

/** Price range in reais for display ("R$ 10,00 a R$ 80,00"). */
export function formatPriceRange(range: { min: number; max: number }): string {
  return t('format.range', { min: formatMoney(Math.round(range.min * 100)), max: formatMoney(Math.round(range.max * 100)) });
}

/** Sorting of a column, as the grid understands it (`id` = API field). */
export interface GridSort {
  id: string;
  desc: boolean;
}

/**
 * The query of a grid in controlled mode (order, filters and page, in the shape common to the table
 * grids, without importing the view): the presenter keeps it, in the address; the grid only asks.
 */
export interface GridQuery {
  sorting: GridSort[];
  columnFilters: { id: string; value: unknown }[];
  globalFilter: string;
  /** Page from 0. */
  pageIndex: number;
  pageSize: number;
}

/** The grid query for the page (from 1), the size and the order from the address. */
export function gridQueryOf(page: number, size: number, sort: readonly SortTerm[]): GridQuery {
  return {
    sorting: sort.map((term) => ({ id: term.field, desc: term.desc })),
    columnFilters: [],
    globalFilter: '',
    pageIndex: Math.max(0, page - 1),
    pageSize: size,
  };
}

/** The grid order as API terms, only with the sortable columns. */
export function sortOfGrid(sorting: readonly GridSort[], allowed: readonly string[]): SortTerm[] {
  const terms: SortTerm[] = [];
  for (const item of sorting) {
    if (allowed.includes(item.id) && !terms.some((term) => term.field === item.id)) terms.push({ field: item.id, desc: item.desc });
  }
  return terms;
}

/** Two equal orders? */
export function sameSort(a: readonly SortTerm[], b: readonly SortTerm[]): boolean {
  return a.length === b.length && a.every((term, i) => term.field === b[i]!.field && term.desc === b[i]!.desc);
}

/** EAN-13 with the correct check digit (empty is valid: the EAN is optional). */
export function isValidEan(ean: string): boolean {
  if (ean === '') return true;
  if (!/^\d{13}$/.test(ean)) return false;
  const digits = ean.split('').map(Number);
  const sum = digits.slice(0, 12).reduce((total, digit, i) => total + digit * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === digits[12];
}

/** Typed tags ("Cães, premium") as codes (`caes`, `premium`), without repeats. */
export function parseTags(text: string): string[] {
  const codes = text
    .split(/[,;]/)
    .map((part) =>
      part
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, ''),
    )
    .filter((code) => /^[a-z0-9][a-z0-9_-]{0,31}$/.test(code));
  return [...new Set(codes)];
}
