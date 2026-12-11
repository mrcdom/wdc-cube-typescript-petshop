/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /vendas/:id/pagamentos` — paga o rascunho. A autorização é lenta: 202 com a tarefa que a acompanha
 * (`TaskGet`); a tarefa termina com erro se o cartão for recusado.
 *
 *   const { taskId } = await new PaymentAuthorize().id(7).payments([{ method: 'pix', amount: 5000, installments: 1 }]).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute, TaskStarted } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SalePayment } from './sale_types';

/** Paga o rascunho. */
export class PaymentAuthorize extends RestAction<PaymentAuthorize.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/vendas/:id/pagamentos' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** A venda. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Os pagamentos (a soma fecha com o total da venda). */
  payments(payments: readonly SalePayment[]): this {
    return this.bodyField('payments', payments);
  }

  /** O corpo inteiro; substitui o corpo. */
  fields(fields: PaymentAuthorize.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): PaymentAuthorize.Outcome {
    return this.decoded(reply, { taskId: (reply.body as TaskStarted).taskId });
  }

  override encode(outcome: PaymentAuthorize.Outcome): RestResponse {
    return { status: outcome.status, body: { taskId: outcome.taskId } satisfies TaskStarted };
  }
}

export namespace PaymentAuthorize {
  /** O corpo do pedido. */
  export interface Fields {
    payments: readonly SalePayment[];
  }

  export interface Outcome extends RestOutcome {
    /** A tarefa que acompanha a autorização (`TaskGet`). */
    taskId: number;
  }

  export const Errors = {
    NotFound: SaleErrors.NotFound,
    AlreadyClosed: SaleErrors.AlreadyClosed,
    NoItems: SaleErrors.NoItems,
    InstallmentsCredit: SaleErrors.InstallmentsCredit,
    PaymentRequired: SaleErrors.PaymentRequired,
    PaymentSum: SaleErrors.PaymentSum,
    CreditNeedsCustomer: SaleErrors.CreditNeedsCustomer,
    RegisterClosed: SaleErrors.RegisterClosed,
    StockShort: SaleErrors.StockShort,
    Invalid: SaleErrors.Invalid,
  } as const;
}
