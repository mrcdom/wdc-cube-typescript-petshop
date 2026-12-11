/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /cash-registers/:id/movements` — registra uma sangria ou um suprimento no caixa aberto. 201 com o caixa.
 *
 *   const { register } = await new CashMovementCreate().id(3).kind('withdrawal').amount(5000).note('banco').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashMovementKind, type CashSummary } from './cash_types';

/** Registra uma sangria ou um suprimento no caixa aberto. */
export class CashMovementCreate extends RestAction<CashMovementCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers/:id/movements' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];

  /** O caixa. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Sangria ou suprimento. */
  kind(kind: CashMovementKind): this {
    return this.bodyField('kind', kind);
  }

  /** O valor, em centavos. */
  amount(amount: number): this {
    return this.bodyField('amount', amount);
  }

  /** Observação (até 200 letras). */
  note(note: string): this {
    return this.bodyField('note', note);
  }

  /** O corpo inteiro; substitui o corpo. */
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
  /** O corpo do pedido. */
  export interface Fields {
    kind: CashMovementKind;
    amount: number;
    note?: string | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** O caixa, com os totais. */
    register: CashSummary;
  }

  export const Errors = {
    NotFound: CashErrors.NotFound,
    AlreadyClosed: CashErrors.AlreadyClosed,
    WithdrawalTooHigh: CashErrors.WithdrawalTooHigh,
    Invalid: CashErrors.Invalid,
  } as const;
}
