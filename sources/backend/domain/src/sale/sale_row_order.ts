/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { SALE_SORT_FIELDS } from 'petshop-shared-api';
import type { Sortable, SortTermOf } from '../util/sort';
import type { Sale } from './sale';

/** A field the sale rows order by (the list's and the export's `sort`). */
export type SaleRowField = (typeof SALE_SORT_FIELDS)[number];

/** A term of the sale rows' order. */
export type SaleRowOrder = SortTermOf<SaleRowField>;

/**
 * The value each field of the order reads from a sale read with the row's fields (the names of the unit, the seller and
 * the customer; an anonymous sale's customer is the empty name): what the service sorts by (`sortBy`), and what the
 * index's sort keys are made of.
 */
export const SALE_ROW_VALUES: Sortable<Sale> & Record<SaleRowField, (sale: Sale) => string | number> = {
  id: (s) => s.id ?? 0,
  at: (s) => s.at ?? '',
  total: (s) => s.total ?? 0,
  sellerName: (s) => s.seller?.name ?? '',
  customerName: (s) => s.customer?.name ?? '',
  unitName: (s) => s.unit?.name ?? '',
  itemCount: (s) => s.itemCount ?? 0,
  status: (s) => s.status ?? '',
};
