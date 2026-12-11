/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/history` — the customer's visits and purchases (up to 100 of each, most recent first).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CustomerErrors, type CustomerHistory } from './customer_types';

/** The customer's history. */
export class CustomerHistoryGet extends RestAction<CustomerHistoryGet.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/customers/:id/history',
  };

  /** The customer. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): CustomerHistoryGet.Outcome {
    return this.decoded(reply, { history: reply.body as CustomerHistory });
  }

  override encode(outcome: CustomerHistoryGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.history };
  }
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
