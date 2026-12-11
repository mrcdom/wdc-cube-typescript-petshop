/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers` — opens today's cash register in one of the user's units, with the opening amount. 201 with the register.
 *
 *   const { register } = await new CashRegisterCreate({ fields: { unitId: 1, opening: 20_000 } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashSummary } from './cash_types';

/** Opens today's cash register in one of the user's units, with the opening amount. */
export class CashRegisterCreate extends RestAction<CashRegisterCreate.Outcome, CashRegisterCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<CashRegisterCreate.Outcome> = Reply.body('register');

  // prettier-ignore
  /** The opening: the unit and the cash in the drawer (cents). */
  @body(object) fields!: CashRegisterCreate.Fields;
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
