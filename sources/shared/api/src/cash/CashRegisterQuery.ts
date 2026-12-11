/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /cash-registers` — the unit's cash registers: those of the last 30 days, or only the given date's. Newest first.
 *
 *   const { registers } = await new CashRegisterQuery().unit(1).date('2026-12-10').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { CashSummary } from './cash_types';

/** The unit's cash registers. */
export class CashRegisterQuery extends RestAction<CashRegisterQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/cash-registers' };

  /** The unit (`unit`); absent: the user's first. */
  unit(unitId: number | undefined): this {
    this.queryParams['unit'] = unitId;
    return this;
  }

  /** Only the register of the date (`date`, ISO). */
  date(date: string | undefined): this {
    this.queryParams['date'] = date || undefined;
    return this;
  }

  protected override decode(reply: RestReply): CashRegisterQuery.Outcome {
    return this.decoded(reply, { registers: reply.body as CashSummary[] });
  }

  override encode(outcome: CashRegisterQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.registers };
  }
}

export namespace CashRegisterQuery {
  export interface Outcome extends RestOutcome {
    /** The registers, newest first. */
    registers: CashSummary[];
  }
}
