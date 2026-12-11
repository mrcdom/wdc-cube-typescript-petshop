/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/movements` — records a withdrawal or a deposit in the open cash register. 201 with the register.
 *
 *   const { register } = await new CashMovementCreate({ id: 3, fields: { kind: 'withdrawal', amount: 5000, note: 'bank' } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashMovementKind, type CashSummary } from './cash_types';

/** Records a withdrawal or a deposit in the open cash register. */
export class CashMovementCreate extends RestAction<CashMovementCreate.Outcome, CashMovementCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers/:id/movements' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<CashMovementCreate.Outcome> = Reply.body('register');

  // prettier-ignore
  /** The cash register. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The movement: kind, amount (cents) and note. */
  @body(object)   fields!: CashMovementCreate.Fields;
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
