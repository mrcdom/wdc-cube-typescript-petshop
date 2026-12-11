/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers/:id` — a cash register, with the totals.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CashErrors, type CashSummary } from './cash_types';

/** A cash register, with the totals. */
export class CashRegisterGet extends RestAction<CashRegisterGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/cash-registers/:id' };

  /** The cash register. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): CashRegisterGet.Outcome {
    return this.decoded(reply, { register: reply.body as CashSummary });
  }

  override encode(outcome: CashRegisterGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.register };
  }
}

export namespace CashRegisterGet {
  export interface Outcome extends RestOutcome {
    /** The cash register, with the totals. */
    register: CashSummary;
  }

  export const Errors = { NotFound: CashErrors.NotFound } as const;
}
