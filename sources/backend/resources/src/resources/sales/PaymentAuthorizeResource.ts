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
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { int, objects, oneOf } from '../../validate';
import { openRegister } from '../cash/cash_mapping';
import { itemName } from '../shared-data';
import { findSale } from './sale_mapping';

export class PaymentAuthorizeResource extends PaymentAuthorize {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<PaymentAuthorize.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data } = caller;
    const { Errors } = PaymentAuthorize;
    const sale = await findSale(caller, pathId(this.pathParams['id']));
    if (sale.status !== 'draft') throw fail(Errors.AlreadyClosed, 'sales.alreadyClosed');
    if (!sale.items.length) throw fail(Errors.NoItems, 'sales.noItems');
    const body = objectBody(this.body);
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
    const customer = sale.customerId ? await data.customers.fetchById(sale.customerId) : null;
    if (payments.some((p) => p.method === 'on_account') && !customer) throw fail(Errors.CreditNeedsCustomer, 'sales.creditNeedsCustomer');
    const today = data.context.now().slice(0, 10);
    const register = await openRegister(caller, sale.unitId, today);
    if (!register) throw fail(Errors.RegisterClosed, 'sales.registerClosed');
    for (const item of sale.items) {
      if (item.kind !== 'product') continue;
      const level = await data.stock.fetchById({ productId: item.refId, unitId: sale.unitId });
      if (!level || level.quantity < item.quantity)
        throw fail(Errors.StockShort, 'sales.stockShort', { item: await itemName(data, item), quantity: level?.quantity ?? 0 });
    }
    const card = payments.some((p) => p.method === 'credit' || p.method === 'debit');
    // simulation: a card with an amount ending in 13 cents is declined
    const declined = card && payments.some((p) => (p.method === 'credit' || p.method === 'debit') && p.amount % 100 === 13);
    const duration = card ? 1800 + Math.round(Math.random() * 1700) : 500;
    if (declined) {
      const task = this.deps.server.startTask('payment', duration, { saleId: sale.id, status: 'draft' }, msg('sales.cardDeclined'));
      return this.outcome({ taskId: task.id }, 202);
    }
    // apply right away (F5 midway does not lose the sale); the task only simulates waiting for the authorization
    for (const item of sale.items) {
      if (item.kind !== 'product') continue;
      const level = (await data.stock.fetchById({ productId: item.refId, unitId: sale.unitId }))!;
      await data.stock.save({ ...level, quantity: level.quantity - item.quantity });
    }
    const onAccount = payments.filter((p) => p.method === 'on_account').reduce((s, p) => s + p.amount, 0);
    if (onAccount && customer) await data.customers.save({ ...customer, balance: customer.balance - onAccount });
    await data.sales.save({ ...sale, status: 'paid', payments, cashId: register.id, at: data.context.now() });
    // the task saves nothing when it completes (it only keeps the result): the sale is already paid in this transaction
    const task = this.deps.server.startTask('payment', duration, { saleId: sale.id, status: 'paid' });
    return this.outcome({ taskId: task.id }, 202);
  }
}
