/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /sales/:id/payments` on the server: checks the payments, the open cash register and the stock; applies right away
 * (deducts the stock, posts the on-account amount, marks the sale paid) and starts the task that simulates waiting for
 * the authorization. A card with an amount ending in 13 cents is declined: nothing is saved and the task ends with an
 * error.
 */
import { PAYMENT_METHODS, PaymentAuthorize } from 'petshop-shared-api';
import { money, msg } from '../../i18n/i18n';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { int, objects, oneOf, received } from '../../validate';
import { openRegister } from '../cash/cash_mapping';
import { saleItemName, saleItemsNamedProjection, saleOf } from '../shared-data';

import { setStockQuantity, stockLevelAt } from '../shared-data/stock_rows';
import { findSale } from './sale_mapping';
import { ProjectionValues } from 'wdc-persistence-domain';
import type { Sale } from 'petshop-backend-domain';

const PV = ProjectionValues.INSTANCE;

/** The customer's balance: what an on-account payment reads and writes. */
const BALANCE = { id: PV.i64, balance: PV.i32 };

/** What the payment writes: the status, the payments, the cash register and the moment. */
const PAID: Sale = {
  status: 'paid',
  payments: PV.singletonList({ method: 'cash' as const, amount: PV.i32, installments: PV.i32 }),
  cashRegister: { id: PV.i64 },
  at: PV.str,
};

export class PaymentAuthorizeImpl extends ApiImpl<PaymentAuthorize> {
  constructor() {
    super(PaymentAuthorize);
  }

  async execute(action: PaymentAuthorize, session: ServerSession): Promise<PaymentAuthorize.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo } = caller;
    const { Errors } = PaymentAuthorize;
    // the record's fields (the payments, the keys of the relations), with the items' names
    // prettier-ignore
    const bean = await findSale(caller, action.id, {
      id:           PV.i64,
      unit:         { id: PV.i64 },
      cashRegister: { id: PV.i64 },
      seller:       { id: PV.i64 },
      customer:     { id: PV.i64 },
      status:       'draft',
      items:        saleItemsNamedProjection(),
      payments:     PV.singletonList({ method: 'cash' as const, amount: PV.i32, installments: PV.i32 }),
      total:        PV.i32,
      at:           PV.str,
    });
    const sale = saleOf(bean);
    if (sale.status !== 'draft') throw fail(Errors.AlreadyClosed, 'sales.alreadyClosed');
    if (!sale.items.length) throw fail(Errors.NoItems, 'sales.noItems');
    const body = received(action.fields);
    const payments = objects(body, 'payments', { label: 'payments' }).map((o) => {
      const method = oneOf(o, 'method', PAYMENT_METHODS, { label: 'paymentMethod' });
      const amount = int(o, 'amount', { label: 'amount', min: 1 });
      const installments = int(o, 'installments', { label: 'installments', min: 1, max: 12, required: false }) ?? 1;
      if (installments > 1 && method !== 'credit') throw fail(Errors.InstallmentsCredit, 'sales.installmentsCredit');
      return { method, amount, installments };
    });
    if (!payments.length) throw fail(Errors.PaymentRequired, 'sales.paymentRequired');
    const paid = payments.reduce((s, p) => s + p.amount, 0);
    if (paid !== sale.total) throw fail(Errors.PaymentSum, 'sales.paymentSum', { paid: money(paid), total: money(sale.total) });
    // prettier-ignore
    const customer = sale.customerId ? await repo.customers.fetchById(sale.customerId, BALANCE) : null;

    if (payments.some((p) => p.method === 'on_account') && !customer) throw fail(Errors.CreditNeedsCustomer, 'sales.creditNeedsCustomer');
    const today = repo.context.now().slice(0, 10);
    const register = await openRegister(caller, sale.unitId, today);
    if (!register) throw fail(Errors.RegisterClosed, 'sales.registerClosed');
    for (const [k, item] of sale.items.entries()) {
      if (item.kind !== 'product') continue;
      const level = await stockLevelAt(repo, item.refId, sale.unitId);
      if (!level || level.quantity < item.quantity)
        throw fail(Errors.StockShort, 'sales.stockShort', { item: saleItemName(bean.items![k]!, repo.context.locale), quantity: level?.quantity ?? 0 });
    }
    const card = payments.some((p) => p.method === 'credit' || p.method === 'debit');
    // simulation: a card with an amount ending in 13 cents is declined
    const declined = card && payments.some((p) => (p.method === 'credit' || p.method === 'debit') && p.amount % 100 === 13);
    const duration = card ? 1800 + Math.round(Math.random() * 1700) : 500;
    if (declined) {
      const task = session.server.startTask('payment', duration, { saleId: sale.id, status: 'draft' }, msg('sales.cardDeclined'));
      return action.outcome({ taskId: task.id }, 202);
    }
    // apply right away (F5 midway does not lose the sale); the task only simulates waiting for the authorization
    for (const item of sale.items) {
      if (item.kind !== 'product') continue;
      const level = (await stockLevelAt(repo, item.refId, sale.unitId))!;
      await setStockQuantity(repo, level, level.quantity - item.quantity);
    }
    const onAccount = payments.filter((p) => p.method === 'on_account').reduce((s, p) => s + p.amount, 0);
    if (onAccount && customer) await repo.customers.update({ id: customer.id, balance: customer.balance! - onAccount }, customer, BALANCE);
    await repo.sales.update({ id: sale.id, status: 'paid', payments, cashRegister: { id: register.id! }, at: repo.context.now() }, bean, PAID);
    // the task saves nothing when it completes (it only keeps the result): the sale is already paid in this transaction
    const task = session.server.startTask('payment', duration, { saleId: sale.id, status: 'paid' });
    return action.outcome({ taskId: task.id }, 202);
  }
}
