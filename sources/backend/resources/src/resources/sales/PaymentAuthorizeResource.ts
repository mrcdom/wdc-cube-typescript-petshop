/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /vendas/:id/pagamentos` no servidor: confere os pagamentos, o caixa aberto e o estoque; aplica já (baixa o
 * estoque, lança o fiado, marca a venda paga) e inicia a tarefa que simula a espera da autorização. Cartão com valor
 * terminado em 13 centavos é recusado: nada se grava e a tarefa termina com erro.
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
    if (sale.status !== 'rascunho') throw fail(Errors.AlreadyClosed, 'sales.alreadyClosed');
    if (!sale.items.length) throw fail(Errors.NoItems, 'sales.noItems');
    const body = objectBody(this.body);
    const payments = objects(body, 'payments', { label: 'Pagamentos' }).map((o) => {
      const method = oneOf(o, 'method', PAYMENT_METHODS, { label: 'Forma de pagamento' });
      const amount = int(o, 'amount', { label: 'Valor', min: 1 });
      const installments = int(o, 'installments', { label: 'Parcelas', min: 1, max: 12, required: false }) ?? 1;
      if (installments > 1 && method !== 'credito') throw fail(Errors.InstallmentsCredit, 'sales.installmentsCredit');
      return { method, amount, installments };
    });
    if (!payments.length) throw fail(Errors.PaymentRequired, 'sales.paymentRequired');
    const paid = payments.reduce((s, p) => s + p.amount, 0);
    if (paid !== sale.total) throw fail(Errors.PaymentSum, 'sales.paymentSum', { paid: money(paid), total: money(sale.total) });
    const customer = sale.customerId ? await data.customers.fetchById(sale.customerId) : null;
    if (payments.some((p) => p.method === 'fiado') && !customer) throw fail(Errors.CreditNeedsCustomer, 'sales.creditNeedsCustomer');
    const today = data.context.now().slice(0, 10);
    const register = await openRegister(caller, sale.unitId, today);
    if (!register) throw fail(Errors.RegisterClosed, 'sales.registerClosed');
    for (const item of sale.items) {
      if (item.kind !== 'produto') continue;
      const level = await data.stock.fetchById({ productId: item.refId, unitId: sale.unitId });
      if (!level || level.quantity < item.quantity)
        throw fail(Errors.StockShort, 'sales.stockShort', { item: await itemName(data, item), quantity: level?.quantity ?? 0 });
    }
    const card = payments.some((p) => p.method === 'credito' || p.method === 'debito');
    // simulação: cartão com valor terminado em 13 centavos é recusado
    const declined = card && payments.some((p) => (p.method === 'credito' || p.method === 'debito') && p.amount % 100 === 13);
    const duration = card ? 1800 + Math.round(Math.random() * 1700) : 500;
    if (declined) {
      const task = this.deps.server.startTask('pagamento', duration, { saleId: sale.id, status: 'rascunho' }, msg('sales.cardDeclined'));
      return this.outcome({ taskId: task.id }, 202);
    }
    // aplica já (F5 no meio não perde a venda); a tarefa só simula a espera da autorização
    for (const item of sale.items) {
      if (item.kind !== 'produto') continue;
      const level = (await data.stock.fetchById({ productId: item.refId, unitId: sale.unitId }))!;
      await data.stock.save({ ...level, quantity: level.quantity - item.quantity });
    }
    const fiado = payments.filter((p) => p.method === 'fiado').reduce((s, p) => s + p.amount, 0);
    if (fiado && customer) await data.customers.save({ ...customer, balance: customer.balance - fiado });
    await data.sales.save({ ...sale, status: 'paga', payments, cashId: register.id, at: data.context.now() });
    // a tarefa não grava nada ao concluir (só guarda o resultado): a venda já está paga nesta transação
    const task = this.deps.server.startTask('pagamento', duration, { saleId: sale.id, status: 'paga' });
    return this.outcome({ taskId: task.id }, 202);
  }
}
