/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers/:id` — a cash register, with the totals.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CashErrors, type CashSummary } from './cash_types';

/** A cash register, with the totals. */
export class CashRegisterGet extends RestAction<CashRegisterGet.Outcome, CashRegisterGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/cash-registers/:id' };
  static override readonly reply: Reply<CashRegisterGet.Outcome> = Reply.body('register');

  // prettier-ignore
  /** The cash register. */
  @path('id', id) id!: number;
}

export namespace CashRegisterGet {
  export interface Outcome extends RestOutcome {
    /** The cash register, with the totals. */
    register: CashSummary;
  }

  export const Errors = { NotFound: CashErrors.NotFound } as const;
}
