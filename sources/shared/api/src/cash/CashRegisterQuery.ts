/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /cash-registers` — os caixas da unidade: os dos últimos 30 dias, ou só o da data dada. Mais novo primeiro.
 *
 *   const { registers } = await new CashRegisterQuery().unit(1).date('2026-12-10').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { CashSummary } from './cash_types';

/** Os caixas da unidade. */
export class CashRegisterQuery extends RestAction<CashRegisterQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/cash-registers' };

  /** A unidade (`unidade`); ausente: a primeira do usuário. */
  unit(unitId: number | undefined): this {
    this.queryParams['unit'] = unitId;
    return this;
  }

  /** Só o caixa da data (`data`, ISO). */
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
    /** Os caixas, mais novo primeiro. */
    registers: CashSummary[];
  }
}
