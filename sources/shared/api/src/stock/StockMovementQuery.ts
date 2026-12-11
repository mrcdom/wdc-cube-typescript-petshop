/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock/movements` — the last 200 movements of one of the user's units (of one product, or all), from the
 * newest to the oldest.
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { type StockMovement } from './stock_types';

/** The last stock movements. */
export class StockMovementQuery extends RestAction<StockMovementQuery.Outcome, StockMovementQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/stock/movements' };
  static override readonly reply: Reply<StockMovementQuery.Outcome> = Reply.body('movements');

  // prettier-ignore
  /** The unit (one of the user's; default: the first). */
  @query('unit', id)    unit?: number;
  // prettier-ignore
  /** Only this product's movements. */
  @query('product', id) product?: number;
}

export namespace StockMovementQuery {
  export interface Outcome extends RestOutcome {
    movements: StockMovement[];
  }
}
