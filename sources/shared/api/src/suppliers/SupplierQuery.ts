/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers` — a page of suppliers (search in the name, CNPJ and contacts), with the count of products and
 * of open orders.
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text, page, size, sort } from '../codecs/index';
import { PAGE_SIZES, type Page, type PageSize, type RestOutcome, type RestRoute, type SortTerm } from '../rest_types';
import { SUPPLIER_SORT_FIELDS, type SupplierRow } from './supplier_types';

/** A page of suppliers. */
export class SupplierQuery extends RestAction<SupplierQuery.Outcome, SupplierQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/suppliers' };
  static override readonly reply: Reply<SupplierQuery.Outcome> = Reply.body('page');

  // prettier-ignore
  /** Search (accent- and case-insensitive). */
  @query('q', text)                          search?: string;
  // prettier-ignore
  /** Page, starting at 0 (beyond the last, the last). */
  @query('page', page)                       page?: number;
  // prettier-ignore
  /** Rows per page (25, 50 or 100). */
  @query('size', size(PAGE_SIZES))           size?: PageSize;
  // prettier-ignore
  /** Order (`id`, `name`, `cnpj`, `leadDays`, `productCount`, `openOrders`); empty = by name. */
  @query('sort', sort(SUPPLIER_SORT_FIELDS)) sort: readonly SortTerm[] = [];
}

export namespace SupplierQuery {
  export interface Outcome extends RestOutcome {
    page: Page<SupplierRow>;
  }
}
