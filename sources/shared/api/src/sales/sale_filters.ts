/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The filters the sale list and the export share (`SaleQuery`, `SaleExport`): unit, period or range, seller, payment
 * method, status, customer, search and order.
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { choice, day, id, sort, text } from '../codecs/index';
import type { RestOutcome, SortTerm } from '../rest_types';
import { PAYMENT_METHODS, SALE_PERIODS, SALE_SORT_FIELDS, SALE_STATUSES, type PaymentMethod, type SalePeriod, type SaleStatus } from './sale_types';

/** An action over the sales of a query. */
export abstract class SaleFilters<O extends RestOutcome, A> extends RestAction<O, A> {
  /** Unit; absent: all of the user's. */
  @query('unit', id)                        unit?: number;
  /** Period ending today. */
  @query('period', choice(SALE_PERIODS))    period?: SalePeriod;
  /** First day (inclusive); prevails over the period. */
  @query('from', day)                       from?: string;
  /** Last day (inclusive). */
  @query('to', day)                         to?: string;
  /** Seller. */
  @query('seller', id)                      seller?: number;
  /** Payment method. */
  @query('method', choice(PAYMENT_METHODS)) method?: PaymentMethod;
  /** Status; absent: all but drafts. */
  @query('status', choice(SALE_STATUSES))   status?: SaleStatus;
  /** Customer. */
  @query('customer', id)                    customer?: number;
  /** Search by number, customer or seller. */
  @query('q', text)                         search?: string;
  /** Order (`id`, `at`, `total`, `sellerName`, `customerName`, `unitName`, `itemCount`, `status`); empty: newest first. */
  @query('sort', sort(SALE_SORT_FIELDS))    sort: readonly SortTerm[] = [];
}
