/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /cash-registers/:id/closing` — fecha o caixa com o valor contado. Com vendas em rascunho no dia, responde 409
 * `vendas_em_rascunho` (`CashRegisterClose.Errors.DraftSales`) se não vier `force`. Devolve o caixa.
 *
 *   const { register } = await new CashRegisterClose().id(3).counted(45_000).force(true).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashSummary } from './cash_types';

/** Fecha o caixa com o valor contado. */
export class CashRegisterClose extends RestAction<CashRegisterClose.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers/:id/closing' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];

  /** O caixa. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** O dinheiro contado na gaveta, em centavos. */
  counted(counted: number): this {
    return this.bodyField('counted', counted);
  }

  /** Fecha mesmo com vendas em rascunho no dia. */
  force(force: boolean): this {
    return this.bodyField('force', force);
  }

  /** O corpo inteiro; substitui o corpo. */
  fields(fields: CashRegisterClose.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CashRegisterClose.Outcome {
    return this.decoded(reply, { register: reply.body as CashSummary });
  }

  override encode(outcome: CashRegisterClose.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.register };
  }
}

export namespace CashRegisterClose {
  /** O corpo do pedido. */
  export interface Fields {
    counted: number;
    force?: boolean | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** O caixa, com os totais. */
    register: CashSummary;
  }

  export const Errors = {
    NotFound: CashErrors.NotFound,
    AlreadyClosed: CashErrors.AlreadyClosed,
    DraftSales: CashErrors.DraftSales,
    Invalid: CashErrors.Invalid,
  } as const;
}
