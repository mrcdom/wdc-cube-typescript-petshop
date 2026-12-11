/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /sales/:id/payments` — pays the draft. Authorization is slow: 202 with the task that tracks it
 * (`TaskGet`); the task finishes with an error if the card is declined.
 *
 *   const { taskId } = await new PaymentAuthorize({ id: 7, fields: { payments: [{ method: 'pix', amount: 5000, installments: 1 }] } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SalePayment } from './sale_types';

/** Pays the draft. */
export class PaymentAuthorize extends RestAction<PaymentAuthorize.Outcome, PaymentAuthorize> {
  static override readonly route: RestRoute = { method: 'POST', path: '/sales/:id/payments' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<PaymentAuthorize.Outcome> = Reply.task('taskId');

  // prettier-ignore
  /** The sale. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The payments (the sum matches the sale total). */
  @body(object)   fields!: PaymentAuthorize.Fields;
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
