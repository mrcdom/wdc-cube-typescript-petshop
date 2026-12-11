/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers` — opens today's cash register in one of the user's units, with the opening amount. 201 with the register.
 *
 *   const { register } = await new CashRegisterCreate().unit(1).opening(20_000).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashSummary } from './cash_types';

/** Opens today's cash register in one of the user's units, with the opening amount. */
export class CashRegisterCreate extends RestAction<CashRegisterCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];

  /** The unit. */
  unit(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** The cash in the drawer at opening, in cents. */
  opening(opening: number): this {
    return this.bodyField('opening', opening);
  }

  /** The whole body; replaces the body. */
  fields(fields: CashRegisterCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CashRegisterCreate.Outcome {
    return this.decoded(reply, { register: reply.body as CashSummary });
  }

  override encode(outcome: CashRegisterCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.register };
  }
}

export namespace CashRegisterCreate {
  /** The request body. */
  export interface Fields {
    unitId: number;
    opening: number;
  }

  export interface Outcome extends RestOutcome {
    /** The cash register, with the totals. */
    register: CashSummary;
  }

  export const Errors = { AlreadyOpen: CashErrors.AlreadyOpen, Invalid: CashErrors.Invalid } as const;
}
