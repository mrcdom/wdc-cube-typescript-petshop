/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales` — a page of the query's sales, with the sum of the paid ones (before the search).
 *
 *   const { page } = await new SaleQuery({ unit: 1, period: '30d', page: 0, size: 25 }).run(session);
 */
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { page, size } from '../codecs/index';
import { PAGE_SIZES, type PageSize, type RestOutcome, type RestRoute } from '../rest_types';
import { SaleFilters } from './sale_filters';
import { SaleErrors, type SalesPage } from './sale_types';

/** A page of the query's sales, with the sum of the paid ones. */
export class SaleQuery extends SaleFilters<SaleQuery.Outcome, SaleQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales' };
  static override readonly reply: Reply<SaleQuery.Outcome> = Reply.body('page');

  // prettier-ignore
  /** Page, starting at 0 (beyond the last, the last). */
  @query('page', page)             page?: number;
  // prettier-ignore
  /** Rows per page (25, 50 or 100). */
  @query('size', size(PAGE_SIZES)) size?: PageSize;
}

export namespace SaleQuery {
  export interface Outcome extends RestOutcome {
    /** The page, with `sum`. */
    page: SalesPage;
  }

  export const Errors = { Invalid: SaleErrors.Invalid } as const;
}
