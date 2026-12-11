/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /sales/export` — all the sales of the query (up to the API cap), sorted, for the presentation to build the
 * CSV. Same filters and order as the list, without paging. Answers JSON (as before): the CSV is built on the client.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute, SortTerm } from '../rest_types';
import { SaleErrors, type PaymentMethod, type SalePeriod, type SaleStatus, type SalesExport } from './sale_types';

/** All the sales of the query. */
export class SaleExport extends RestAction<SaleExport.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/sales/export' };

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

  protected override decode(reply: RestReply): SaleExport.Outcome {
    return this.decoded(reply, { rows: reply.body as SalesExport });
  }

  override encode(outcome: SaleExport.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.rows };
  }
}

export namespace SaleExport {
  export interface Outcome extends RestOutcome {
    /** The rows (up to the cap), how many the query has and the sum of the paid ones. */
    rows: SalesExport;
  }

  export const Errors = { Invalid: SaleErrors.Invalid } as const;
}
