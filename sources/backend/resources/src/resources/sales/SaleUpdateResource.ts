/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /sales/:id` on the server: cancels (the reversal of a paid sale, manager only, returns the stock and the
 * on-account amount) or changes the draft's items and customer.
 */
import { SaleUpdate } from 'petshop-shared-api';
import { totalOf } from 'petshop-backend-domain';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { oneOf } from '../../validate';
import { findSale, readCustomerId, readItems, saleDetailById } from './sale_mapping';
import { saleOf } from '../shared-data';
import { setStockQuantity, stockLevelAt } from '../shared-data/stock_rows';
import { ProjectionValues } from 'wdc-framework-domain';
import type { Sale } from 'petshop-backend-domain';

const PV = ProjectionValues.INSTANCE;

/** The customer's balance: what cancelling an on-account payment reads and writes. */
const BALANCE = { id: PV.i64, balance: PV.i32 };

/** What cancelling writes. */
const CANCEL: Sale = { status: 'cancelled' };

/** What changing the draft writes: the items, the customer and the total. */
const DRAFT: Sale = {
  items: PV.singletonList({ kind: 'product' as const, refId: PV.i64, quantity: PV.i32, price: PV.i32, discount: PV.i32 }),
  customer: { id: PV.i64 },
  total: PV.i32,
};

export class SaleUpdateResource extends SaleUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleUpdate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo, user } = caller;
    const bean = await findSale(caller, pathId(this.pathParams['id']));
    const sale = saleOf(bean);
    const body = objectBody(this.body);
    const status = oneOf(body, 'status', ['cancelled'] as const, { label: 'status', required: false });
    if (status === 'cancelled') {
      if (sale.status === 'cancelled') throw fail(SaleUpdate.Errors.AlreadyCancelled, 'sales.alreadyCancelled');
      if (sale.status === 'paid') {
        if (user.profile !== 'manager') throw fail(SaleUpdate.Errors.CancelManagerOnly, 'sales.cancelManagerOnly');
        for (const item of sale.items) {
          if (item.kind !== 'product') continue;
          const level = await stockLevelAt(repo, item.refId, sale.unitId);
          if (level) await setStockQuantity(repo, level, level.quantity + item.quantity);
        }
        const onAccount = sale.payments.filter((p) => p.method === 'on_account').reduce((s, p) => s + p.amount, 0);
        // prettier-ignore
        const customer = sale.customerId ? await repo.customers.fetchById(sale.customerId, BALANCE) : null;

        if (onAccount && customer) await repo.customers.update({ id: customer.id, balance: customer.balance! + onAccount }, customer, BALANCE);
      }
      await repo.sales.update({ id: sale.id, status: 'cancelled' }, bean, CANCEL);
      return this.outcome({ sale: await saleDetailById(caller, sale.id) });
    }
    if (sale.status !== 'draft') throw fail(SaleUpdate.Errors.DraftOnly, 'sales.draftOnly');
    let { items, customerId } = sale;
    if (body['items'] !== undefined) items = await readItems(caller, body, sale.items);
    if (body['customerId'] !== undefined) customerId = await readCustomerId(caller, body);
    await repo.sales.update({ id: sale.id, items, customer: customerId === null ? {} : { id: customerId }, total: totalOf(items) }, bean, DRAFT);
    return this.outcome({ sale: await saleDetailById(caller, sale.id) });
  }
}
