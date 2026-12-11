/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /cash-registers/:id` — um caixa, com os totais.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CashErrors, type CashSummary } from './cash_types';

/** Um caixa, com os totais. */
export class CashRegisterGet extends RestAction<CashRegisterGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/cash-registers/:id' };

  /** O caixa. */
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
    /** O caixa, com os totais. */
    register: CashSummary;
  }

  export const Errors = { NotFound: CashErrors.NotFound } as const;
}
