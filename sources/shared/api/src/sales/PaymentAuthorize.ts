/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /sales/:id/payments` — pays the draft. Authorization is slow: 202 with the task that tracks it
 * (`TaskGet`); the task finishes with an error if the card is declined.
 *
 *   const { taskId } = await new PaymentAuthorize().id(7).payments([{ method: 'pix', amount: 5000, installments: 1 }]).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute, TaskStarted } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SalePayment } from './sale_types';

/** Pays the draft. */
export class PaymentAuthorize extends RestAction<PaymentAuthorize.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/sales/:id/payments' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** The sale. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The payments (the sum matches the sale total). */
  payments(payments: readonly SalePayment[]): this {
    return this.bodyField('payments', payments);
  }

  /** The whole body; replaces the body. */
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
  /** The request body. */
  export interface Fields {
    payments: readonly SalePayment[];
  }

  export interface Outcome extends RestOutcome {
    /** The task that tracks the authorization (`TaskGet`). */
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
