/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /stock` — the stock of one of the user's units (without it, the first), only the alerts or of one category and its
 * descendants.
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, flagOn } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { type StockRow } from './stock_types';

/** The stock of a unit. */
export class StockQuery extends RestAction<StockQuery.Outcome, StockQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/stock' };
  static override readonly reply: Reply<StockQuery.Outcome> = Reply.body('rows');

  // prettier-ignore
  /** The unit (one of the user's; default: the first). */
  @query('unit', id)      unit?: number;
  // prettier-ignore
  /** Only the low and zero ones. */
  @query('alert', flagOn) alertsOnly?: boolean;
  // prettier-ignore
  /** Only the category and its descendants. */
  @query('category', id)  category?: number;
}

export namespace StockQuery {
  export interface Outcome extends RestOutcome {
    rows: StockRow[];
  }
}
