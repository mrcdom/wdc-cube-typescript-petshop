/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers` — a page of customers, with search (name, CPF, e-mail, phone), situation and unit.
 *
 *   const { page } = await new CustomerQuery().search('silva').size(25).sort([{ field: 'name', desc: false }]).run(session);
 */
import { RestAction } from '../rest_action';
import { type Page, type PageSize, type RestOutcome, type RestReply, type RestResponse, type RestRoute, type SortTerm } from '../rest_types';
import { RestErrors } from '../rest_error';
import type { CustomerRow, CustomerSituation } from './customer_types';
import { sortQuery } from './sort_query';

/** A page of customers. */
export class CustomerQuery extends RestAction<CustomerQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers',
  };

  /** Search: all the words in the name, CPF, e-mail or phones. */
  search(search: string | undefined): this {
    this.queryParams['q'] = search;
    return this;
  }

  /** Only those in the situation. */
  situation(situation: CustomerSituation | undefined): this {
    this.queryParams['situation'] = situation;
    return this;
  }

  /** Only those of the unit. */
  unit(unit: number | undefined): this {
    this.queryParams['unit'] = unit;
    return this;
  }

  /** Page starting at 0 (beyond the last, the last). */
  page(page: number): this {
    this.queryParams['page'] = page;
    return this;
  }

  /** Rows per page (25, 50 or 100). */
  size(size: PageSize): this {
    this.queryParams['size'] = size;
    return this;
  }

  /** Sorting (list fields); empty, the default. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = sortQuery(terms);
    return this;
  }

  protected override decode(reply: RestReply): CustomerQuery.Outcome {
    return this.decoded(reply, { page: reply.body as Page<CustomerRow> });
  }

  override encode(outcome: CustomerQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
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
