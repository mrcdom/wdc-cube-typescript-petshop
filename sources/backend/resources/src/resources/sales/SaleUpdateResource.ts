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
import { findSale, readCustomerId, readItems, saleDetail } from './sale_mapping';
import { setStockQuantity, stockLevelAt } from '../shared-data/stock_rows';
import { ProjectionValues } from 'wdc-framework-domain';

/** The customer's balance: what cancelling an on-account payment reads and writes. */
const BALANCE = { id: ProjectionValues.INSTANCE.i64, balance: ProjectionValues.INSTANCE.i32 };

export class SaleUpdateResource extends SaleUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleUpdate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo, user } = caller;
    const sale = await findSale(caller, pathId(this.pathParams['id']));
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
        const customer = sale.customerId ? await repo.customers.fetchById(sale.customerId, BALANCE) : null;
        if (onAccount && customer) await repo.customers.update({ id: customer.id, balance: customer.balance! + onAccount }, customer, BALANCE);
      }
      return this.outcome({ sale: await saleDetail(caller, await repo.sales.save({ ...sale, status: 'cancelled' })) });
    }
    if (sale.status !== 'draft') throw fail(SaleUpdate.Errors.DraftOnly, 'sales.draftOnly');
    let { items, customerId } = sale;
    if (body['items'] !== undefined) items = await readItems(caller, body, sale.items);
    if (body['customerId'] !== undefined) customerId = await readCustomerId(caller, body);
    return this.outcome({ sale: await saleDetail(caller, await repo.sales.save({ ...sale, items, customerId, total: totalOf(items) })) });
  }
}
