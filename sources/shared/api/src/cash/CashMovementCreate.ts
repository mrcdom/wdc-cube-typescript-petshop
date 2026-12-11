/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/movements` — records a withdrawal or a deposit in the open cash register. 201 with the register.
 *
 *   const { register } = await new CashMovementCreate().id(3).kind('withdrawal').amount(5000).note('bank').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashMovementKind, type CashSummary } from './cash_types';

/** Records a withdrawal or a deposit in the open cash register. */
export class CashMovementCreate extends RestAction<CashMovementCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers/:id/movements' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];

  /** The cash register. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Withdrawal or deposit. */
  kind(kind: CashMovementKind): this {
    return this.bodyField('kind', kind);
  }

  /** The amount, in cents. */
  amount(amount: number): this {
    return this.bodyField('amount', amount);
  }

  /** Note (up to 200 characters). */
  note(note: string): this {
    return this.bodyField('note', note);
  }

  /** The whole body; replaces the body. */
  fields(fields: CashMovementCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CashMovementCreate.Outcome {
    return this.decoded(reply, { register: reply.body as CashSummary });
  }

  override encode(outcome: CashMovementCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.register };
  }
}

export namespace CashMovementCreate {
  /** The request body. */
  export interface Fields {
    kind: CashMovementKind;
    amount: number;
    note?: string | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** The cash register, with the totals. */
    register: CashSummary;
  }

  export const Errors = {
    NotFound: CashErrors.NotFound,
    AlreadyClosed: CashErrors.AlreadyClosed,
    WithdrawalTooHigh: CashErrors.WithdrawalTooHigh,
    Invalid: CashErrors.Invalid,
  } as const;
}
