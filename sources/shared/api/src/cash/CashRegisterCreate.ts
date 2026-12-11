/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /cash-registers` — abre o caixa de hoje numa unidade do usuário, com o valor de abertura. 201 com o caixa.
 *
 *   const { register } = await new CashRegisterCreate().unit(1).opening(20_000).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CashErrors, type CashSummary } from './cash_types';

/** Abre o caixa de hoje numa unidade do usuário, com o valor de abertura. */
export class CashRegisterCreate extends RestAction<CashRegisterCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/cash-registers' };
  static override readonly profiles: RestProfiles = ['manager', 'cashier'] satisfies Profile[];

  /** A unidade. */
  unit(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** O dinheiro na gaveta ao abrir, em centavos. */
  opening(opening: number): this {
    return this.bodyField('opening', opening);
  }

  /** O corpo inteiro; substitui o corpo. */
  fields(fields: CashRegisterCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): CashRegisterCreate.Outcome {
    return this.decoded(reply, { register: reply.body as CashSummary });
  }

  override encode(outcome: CashRegisterCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.register };
  }
}

export namespace CashRegisterCreate {
  /** O corpo do pedido. */
  export interface Fields {
    unitId: number;
    opening: number;
  }

  export interface Outcome extends RestOutcome {
    /** O caixa, com os totais. */
    register: CashSummary;
  }

  export const Errors = { AlreadyOpen: CashErrors.AlreadyOpen, Invalid: CashErrors.Invalid } as const;
}
