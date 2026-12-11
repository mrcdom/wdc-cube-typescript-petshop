/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers` — a page of customers, with search (name, CPF, e-mail, phone), situation and unit.
 *
 *   const { page } = await new CustomerQuery({ search: 'silva', size: 25, sort: [{ field: 'name', desc: false }] }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text, id, choice, page, size, sort } from '../codecs/index';
import { PAGE_SIZES, type Page, type PageSize, type RestOutcome, type RestRoute, type SortTerm } from '../rest_types';
import { RestErrors } from '../rest_error';
import { CUSTOMER_SITUATIONS, CUSTOMER_SORT_FIELDS, type CustomerRow, type CustomerSituation } from './customer_types';

/** A page of customers. */
export class CustomerQuery extends RestAction<CustomerQuery.Outcome, CustomerQuery> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers',
  };
  static override readonly reply: Reply<CustomerQuery.Outcome> = Reply.body('page');

  // prettier-ignore
  /** Search: all the words in the name, CPF, e-mail or phones. */
  @query('q', text)                                search?: string;
  // prettier-ignore
  /** Only those in the situation. */
  @query('situation', choice(CUSTOMER_SITUATIONS)) situation?: CustomerSituation;
  // prettier-ignore
  /** Only those of the unit. */
  @query('unit', id)                               unit?: number;
  // prettier-ignore
  /** Page, starting at 0 (beyond the last, the last). */
  @query('page', page)                             page?: number;
  // prettier-ignore
  /** Rows per page (25, 50 or 100). */
  @query('size', size(PAGE_SIZES))                 size?: PageSize;
  // prettier-ignore
  /** Sorting (list fields); empty, by name. */
  @query('sort', sort(CUSTOMER_SORT_FIELDS))       sort: readonly SortTerm[] = [];
}

export namespace CustomerQuery {
  export interface Outcome extends RestOutcome {
    /** The page. */
    page: Page<CustomerRow>;
  }

  export const Errors = {
    BadRequest: RestErrors.BadRequest,
  } as const;
}
