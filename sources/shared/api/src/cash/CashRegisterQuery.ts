/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers` — the unit's cash registers: those of the last 30 days, or only the given date's. Newest first.
 *
 *   const { registers } = await new CashRegisterQuery({ unit: 1, date: '2026-12-10' }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, day } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { CashSummary } from './cash_types';

/** The unit's cash registers. */
export class CashRegisterQuery extends RestAction<CashRegisterQuery.Outcome, CashRegisterQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/cash-registers' };
  static override readonly reply: Reply<CashRegisterQuery.Outcome> = Reply.body('registers');

  // prettier-ignore
  /** The unit; absent: the user's first. */
  @query('unit', id)  unit?: number;
  // prettier-ignore
  /** Only the register of the date (ISO). */
  @query('date', day) date?: string;
}

export namespace CashRegisterQuery {
  export interface Outcome extends RestOutcome {
    /** The registers, newest first. */
    registers: CashSummary[];
  }
}
