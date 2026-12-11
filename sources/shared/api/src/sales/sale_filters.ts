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
  // prettier-ignore
  /** Unit; absent: all of the user's. */
  @query('unit', id)                        unit?: number;
  // prettier-ignore
  /** Period ending today. */
  @query('period', choice(SALE_PERIODS))    period?: SalePeriod;
  // prettier-ignore
  /** First day (inclusive); prevails over the period. */
  @query('from', day)                       from?: string;
  // prettier-ignore
  /** Last day (inclusive). */
  @query('to', day)                         to?: string;
  // prettier-ignore
  /** Seller. */
  @query('seller', id)                      seller?: number;
  // prettier-ignore
  /** Payment method. */
  @query('method', choice(PAYMENT_METHODS)) method?: PaymentMethod;
  // prettier-ignore
  /** Status; absent: all but drafts. */
  @query('status', choice(SALE_STATUSES))   status?: SaleStatus;
  // prettier-ignore
  /** Customer. */
  @query('customer', id)                    customer?: number;
  // prettier-ignore
  /** Search by number, customer or seller. */
  @query('q', text)                         search?: string;
  // prettier-ignore
  /** Order (`id`, `at`, `total`, `sellerName`, `customerName`, `unitName`, `itemCount`, `status`); empty: newest first. */
  @query('sort', sort(SALE_SORT_FIELDS))    sort: readonly SortTerm[] = [];
}
