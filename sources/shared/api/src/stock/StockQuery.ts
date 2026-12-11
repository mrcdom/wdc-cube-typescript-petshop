/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock` — the stock of one of the user's units (without it, the first), only the alerts or of one category and its
 * descendants.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { type StockRow } from './stock_types';

/** The stock of a unit. */
export class StockQuery extends RestAction<StockQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/stock' };

  /** The unit (one of the user's). */
  unit(unit: number | undefined): this {
    this.queryParams['unit'] = unit;
    return this;
  }

  /** Only the low and zero ones. */
  alertsOnly(alertsOnly: boolean | undefined): this {
    this.queryParams['alert'] = alertsOnly ? 1 : undefined;
    return this;
  }

  /** Only the category and its descendants. */
  category(category: number | undefined): this {
    this.queryParams['category'] = category;
    return this;
  }

  protected override decode(reply: RestReply): StockQuery.Outcome {
    return this.decoded(reply, { rows: reply.body as StockRow[] });
  }

  override encode(outcome: StockQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.rows };
  }
}

export namespace StockQuery {
  export interface Outcome extends RestOutcome {
    rows: StockRow[];
  }
}
