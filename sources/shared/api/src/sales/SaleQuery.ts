/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales` — a page of the query's sales, with the sum of the paid ones (before the search).
 *
 *   const { page } = await new SaleQuery().unit(1).period('30d').page(0, 25).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { SaleErrors, type PaymentMethod, type SalePeriod, type SaleStatus, type SalesPage } from './sale_types';

/** A page of the query's sales, with the sum of the paid ones. */
export class SaleQuery extends RestAction<SaleQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales' };

  /** Unit (`unit`); absent: all of the user's. */
  unit(unitId: number | undefined): this {
    this.queryParams['unit'] = unitId;
    return this;
  }

  /** Period ending today (`period`). */
  period(period: SalePeriod | undefined): this {
    this.queryParams['period'] = period;
    return this;
  }

  /** Date range (`from`/`to`, inclusive); `from` prevails over the period. */
  between(from: string | undefined, to: string | undefined): this {
    this.queryParams['from'] = from;
    this.queryParams['to'] = to;
    return this;
  }

  /** Seller (`seller`). */
  seller(sellerId: number | undefined): this {
    this.queryParams['seller'] = sellerId;
    return this;
  }

  /** Payment method (`method`). */
  method(method: PaymentMethod | undefined): this {
    this.queryParams['method'] = method;
    return this;
  }

  /** Status (`status`); absent: all but drafts. */
  saleStatus(status: SaleStatus | undefined): this {
    this.queryParams['status'] = status;
    return this;
  }

  /** Customer (`customer`). */
  customer(customerId: number | undefined): this {
    this.queryParams['customer'] = customerId;
    return this;
  }

  /** Search by number, customer or seller (`q`). */
  search(text: string | undefined): this {
    this.queryParams['q'] = text || undefined;
    return this;
  }

  /** Order (`sort=field:asc,...`); empty: newest first. */
  sort(terms: readonly SortTerm[]): this {
    this.queryParams['sort'] = terms.length ? terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',') : undefined;
    return this;
  }

  /** Page (starting at 0) and rows per page (25, 50, 100). */
  page(page: number, size: number): this {
    this.queryParams['page'] = page;
    this.queryParams['size'] = size;
    return this;
  }

  protected override decode(reply: RestReply): SaleQuery.Outcome {
    return this.decoded(reply, { page: reply.body as SalesPage });
  }

  override encode(outcome: SaleQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.page };
  }
}

export namespace SaleQuery {
  export interface Outcome extends RestOutcome {
    /** The page, with `sum`. */
    page: SalesPage;
  }

  export const Errors = { Invalid: SaleErrors.Invalid } as const;
}
