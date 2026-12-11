/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /cash-registers/:id/closing` — closes the cash register with the counted amount. With draft sales on the day, answers 409
 * `draft_sales` (`CashRegisterClose.Errors.DraftSales`) unless `force` is sent. Returns the register.
 *
 *   const { register } = await new CashRegisterClose({ id: 3, fields: { counted: 45_000, force: true } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashSummary } from './cash_types';

/** Closes the cash register with the counted amount. */
export class CashRegisterClose extends RestAction<CashRegisterClose.Outcome, CashRegisterClose> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers/:id/closing' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<CashRegisterClose.Outcome> = Reply.body('register');

  // prettier-ignore
  /** The cash register. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The closing: the cash counted (cents) and whether to force it. */
  @body(object)   fields!: CashRegisterClose.Fields;
}

export namespace CashRegisterClose {
  /** The request body. */
  export interface Fields {
    counted: number;
    force?: boolean | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** The cash register, with the totals. */
    register: CashSummary;
  }

  export const Errors = {
    NotFound: CashErrors.NotFound,
    AlreadyClosed: CashErrors.AlreadyClosed,
    DraftSales: CashErrors.DraftSales,
    Invalid: CashErrors.Invalid,
  } as const;
}
