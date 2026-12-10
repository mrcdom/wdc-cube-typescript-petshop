/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PATCH /vendas/:id` no servidor: cancela (o estorno de venda paga, só o gerente, devolve o estoque e o fiado) ou
 * altera itens e cliente do rascunho.
 */
import { SaleUpdate } from 'petshop-shared-api';
import { totalOf } from 'petshop-backend-domain';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { oneOf } from '../../validate';
import { findSale, readCustomerId, readItems, saleDetail } from './sale_mapping';

export class SaleUpdateResource extends SaleUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SaleUpdate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data, user } = caller;
    const sale = await findSale(caller, pathId(this.pathParams['id']));
    const body = objectBody(this.body);
    const status = oneOf(body, 'status', ['cancelada'] as const, { label: 'Situação', required: false });
    if (status === 'cancelada') {
      if (sale.status === 'cancelada') throw fail(SaleUpdate.Errors.AlreadyCancelled, 'sales.alreadyCancelled');
      if (sale.status === 'paga') {
        if (user.profile !== 'gerente') throw fail(SaleUpdate.Errors.CancelManagerOnly, 'sales.cancelManagerOnly');
        for (const item of sale.items) {
          if (item.kind !== 'produto') continue;
          const level = await data.stock.fetchById({ productId: item.refId, unitId: sale.unitId });
          if (level) await data.stock.save({ ...level, quantity: level.quantity + item.quantity });
        }
        const fiado = sale.payments.filter((p) => p.method === 'fiado').reduce((s, p) => s + p.amount, 0);
        const customer = sale.customerId ? await data.customers.fetchById(sale.customerId) : null;
        if (fiado && customer) await data.customers.save({ ...customer, balance: customer.balance + fiado });
      }
      return this.outcome({ sale: await saleDetail(caller, await data.sales.save({ ...sale, status: 'cancelada' })) });
    }
    if (sale.status !== 'rascunho') throw fail(SaleUpdate.Errors.DraftOnly, 'sales.draftOnly');
    let { items, customerId } = sale;
    if (body['items'] !== undefined) items = await readItems(caller, body, sale.items);
    if (body['customerId'] !== undefined) customerId = await readCustomerId(caller, body);
    return this.outcome({ sale: await saleDetail(caller, await data.sales.save({ ...sale, items, customerId, total: totalOf(items) })) });
  }
}
