/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/history` — the customer's visits and purchases (up to 100 of each, most recent first).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CustomerErrors, type CustomerHistory } from './customer_types';

/** The customer's history. */
export class CustomerHistoryGet extends RestAction<CustomerHistoryGet.Outcome, CustomerHistoryGet> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers/:id/history',
  };
  static override readonly reply: Reply<CustomerHistoryGet.Outcome> = Reply.body('history');

  // prettier-ignore
  /** The customer. */
  @path('id', id) id!: number;
}

export namespace CustomerHistoryGet {
  export interface Outcome extends RestOutcome {
    /** Visits and purchases. */
    history: CustomerHistory;
  }

  export const Errors = {
    NotFound: CustomerErrors.NotFound,
  } as const;
}
