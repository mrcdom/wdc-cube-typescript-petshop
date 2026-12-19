/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pure calculations of the sales screen: the query, the signature of the list at hand, the accepted order, the
 * valid page, what a grid request changes and the unit's sellers. Nothing here changes the scope: the presenter receives the value and puts it there.
 */
import type { PaymentMethod, SortTerm } from 'petshop-shared-api';
import { DEFAULT_SALES_SORT, SALES_PAGE_SIZE, SALES_SORTABLE } from './sales-table';
import type { SalesGridRequest, SellerOption } from './sales.scope';
import type { SalesQuery, Seller } from './sales.types';

/** Profiles that show up as seller. */
export const SELLER_PROFILES: readonly string[] = ['manager', 'receptionist', 'cashier'];

/** What the screen filters (the scope fields that go to the query). */
export interface SalesFilter {
  readonly period: string;
  readonly seller?: number | undefined;
  readonly method?: PaymentMethod | undefined;
  /** Page, from 1. */
  readonly page: number;
  readonly sort: readonly SortTerm[];
}

/** The API query for the filter in the unit. */
export function salesQueryOf(unitId: number, filter: SalesFilter): SalesQuery {
  const { period, seller, method, page, sort } = filter;
  return { unitId, period, sellerId: seller, method, page: page - 1, size: SALES_PAGE_SIZE, sort };
}

/** What identifies the list at hand (unit, filter and the day, on which the periods depend). */
export function salesSignature(unitId: number, filter: SalesFilter, day: string): string {
  const { period, seller, method, page, sort } = filter;
  return JSON.stringify([unitId, period, seller, method, page, sort, day]);
}

/** The order requested by the grid, only with sortable columns; the default becomes empty (out of the address). */
export function normalizeSalesSort(sort: readonly SortTerm[]): SortTerm[] {
  const allowed: readonly string[] = SALES_SORTABLE;
  const terms = sort.filter((term) => allowed.includes(term.field)).slice(0, 2);
  return JSON.stringify(terms) === JSON.stringify(DEFAULT_SALES_SORT) ? [] : terms;
}

/** The requested page, an integer between 1 and `pageCount`. */
export function clampSalesPage(page: number, pageCount: number): number {
  return Math.min(Math.max(1, Math.trunc(page) || 1), pageCount);
}

/**
 * What the grid's request changes: another order goes to the first page, otherwise the requested page (valid);
 * `undefined`: what the grid already shows.
 */
export function salesGridChange(
  request: SalesGridRequest,
  current: { readonly sort: readonly SortTerm[]; readonly page: number; readonly pageCount: number },
): { sort: SortTerm[]; page: number } | undefined {
  const sort = normalizeSalesSort(request.sort);
  const sortChanged = JSON.stringify(sort) !== JSON.stringify(current.sort);
  const page = sortChanged ? 1 : clampSalesPage(request.page, current.pageCount);
  if (!sortChanged && page === current.page) return undefined;
  return { sort, page };
}

/** The unit's sellers, in name order (`compare` is the language's). */
export function sellerOptionsOf(users: readonly Seller[], unitId: number, compare: (a: string, b: string) => number): SellerOption[] {
  return users
    .filter((user) => SELLER_PROFILES.includes(user.profile) && user.unitIds.includes(unitId))
    .map((user) => ({ id: user.id, label: user.name }))
    .sort((a, b) => compare(a.label, b.label));
}
