/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock/movements` — the last 200 movements of one of the user's units (of one product, or all), from the
 * newest to the oldest.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { type StockMovement } from './stock_types';

/** The last stock movements. */
export class StockMovementQuery extends RestAction<StockMovementQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/stock/movements' };

  /** The unit (one of the user's). */
  unit(unit: number | undefined): this {
    this.queryParams['unit'] = unit;
    return this;
  }

  /** Only this product's movements. */
  product(product: number | undefined): this {
    this.queryParams['product'] = product;
    return this;
  }

  protected override decode(reply: RestReply): StockMovementQuery.Outcome {
    return this.decoded(reply, { movements: reply.body as StockMovement[] });
  }

  override encode(outcome: StockMovementQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.movements };
  }
}

export namespace StockMovementQuery {
  export interface Outcome extends RestOutcome {
    movements: StockMovement[];
  }
}
