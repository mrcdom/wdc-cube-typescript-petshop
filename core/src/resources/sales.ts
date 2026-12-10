/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * PDV (venda em rascunho = carrinho no servidor), pagamentos com autorização lenta, vendas, recibo e
 * caixas — área D (fase 5).
 */
import { PAYMENT_METHODS, SIZES, type CashRegister, type PaymentMethod, type Sale, type SaleSummary } from 'petshop-contract';
import { badRequest, conflict, created, forbidden, HttpError, invalid, notFound, text } from '../http';
import { money, msg } from '../i18n/i18n';
import { paginate, readSortParam, sortBy, textFilter, type Sortable } from '../query';
import { assertUnit, bodyOf, idParam, queryChoice, queryDate, queryId, type Ctx, type Route } from '../route';
import { cashOf, expectedCash, totalOf } from '../seed/sales';
import { addDays } from '../util/dates';
import { escapeXml } from '../util/text';
import { int, objects, oneOf, str } from '../validate';
import { itemName, saleRow } from './shared-data';
import { CashRegisterCriteria, SaleCriteria } from '../data/criteria';

const SELLERS = ['gerente', 'recepcao', 'caixa'] as const;

/** Períodos aceitos em `periodo`. */
export const SALE_PERIODS = ['hoje', '7d', '30d', 'mes', '90d', '6m'] as const;

const SALE_SORT: Sortable<SaleSummary> = {
  id: (r) => r.id,
  at: (r) => r.at,
  total: (r) => r.total,
  sellerName: (r) => r.sellerName,
  customerName: (r) => r.customerName,
  unitName: (r) => r.unitName,
  itemCount: (r) => r.itemCount,
  status: (r) => r.status,
};

/** Primeiro dia (inclusive) de um período terminando hoje. */
export function periodStart(period: (typeof SALE_PERIODS)[number], today: string): string {
  switch (period) {
    case 'hoje':
      return today;
    case '7d':
      return addDays(today, -6);
    case '30d':
      return addDays(today, -29);
    case 'mes':
      return `${today.slice(0, 8)}01`;
    case '90d':
      return addDays(today, -89);
    case '6m':
      return addDays(today, -182);
  }
}

async function getSale(ctx: Ctx): Promise<Sale> {
  const sale = await ctx.data.sales.fetchById(idParam(ctx));
  if (!sale || !ctx.user.unitIds.includes(sale.unitId)) throw notFound('sale');
  return sale;
}

async function saleDetail(ctx: Ctx, sale: Sale) {
  const items = [];
  for (const i of sale.items) items.push({ ...i, name: await itemName(ctx.data, i), subtotal: i.price * i.quantity - i.discount });
  return { ...(await saleRow(ctx.data, sale)), items };
}

/**
 * Itens do corpo, com o preço do catálogo. O de um serviço depende do porte (`size`); sem porte, o
 * serviço que já estava na mesma posição da venda mantém o preço que tinha — o porte não é guardado
 * no item, e o PDV reenvia a lista inteira a cada mudança.
 */
async function readItems(ctx: Ctx, body: Record<string, unknown>, current: Sale['items'] = []): Promise<Sale['items']> {
  const result: Sale['items'] = [];
  for (const [index, o] of objects(body, 'items', { label: 'Itens' }).entries()) {
    const kind = oneOf(o, 'kind', ['produto', 'servico'] as const, { label: 'Tipo do item' });
    const refId = int(o, 'refId', { label: 'Item' });
    const quantity = int(o, 'quantity', { label: 'Quantidade', min: 1, max: 999 });
    let price: number;
    if (kind === 'produto') {
      const product = await ctx.data.products.fetchById(refId);
      if (!product || !product.active) throw invalid('sales.productMissing');
      price = product.price;
    } else {
      const service = await ctx.data.services.fetchById(refId);
      if (!service) throw invalid('sales.serviceMissing');
      const size = oneOf(o, 'size', SIZES, { label: 'Porte', required: false });
      const before = current[index];
      const kept = !size && before?.kind === 'servico' && before.refId === refId ? before : undefined;
      price = kept ? kept.price : service.prices[size ?? 'M'];
    }
    const discount = int(o, 'discount', { label: 'Desconto', min: 0, required: false }) ?? 0;
    if (discount > price * quantity) throw invalid('sales.discountTooHigh');
    result.push({ kind, refId, quantity, price, discount });
  }
  return result;
}

/** Caixa aberto da unidade no dia. */
async function openRegister(ctx: Ctx, unitId: number, date: string): Promise<CashRegister | undefined> {
  const registers = await ctx.data.cashRegisters.list(new CashRegisterCriteria().unitId().eq(unitId).date().eq(date));
  return registers.find((r) => r.closing === null);
}

/** Caixa com os totais do dia. */
async function cashRow(ctx: Ctx, register: CashRegister) {
  const sales = await ctx.data.sales.list(new SaleCriteria().cashId().eq(register.id).status().eq('paga'));
  const byMethod = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, 0])) as Record<PaymentMethod, number>;
  let saleCount = 0;
  let cashIn = 0;
  for (const sale of sales) {
    saleCount++;
    cashIn += cashOf(sale);
    for (const p of sale.payments) byMethod[p.method] += p.amount;
  }
  return { ...register, unitName: (await ctx.data.units.fetchById(register.unitId))?.name ?? '', saleCount, byMethod, cashSales: cashIn, expected: expectedCash(register, cashIn) };
}

async function getRegister(ctx: Ctx): Promise<CashRegister> {
  const register = await ctx.data.cashRegisters.fetchById(idParam(ctx));
  if (!register || !ctx.user.unitIds.includes(register.unitId)) throw notFound('register');
  return register;
}

/** O recibo em HTML, no idioma do pedido (os dados — unidade, itens, pessoas — ficam como estão). */
async function receiptHtml(ctx: Ctx, sale: Sale): Promise<string> {
  const { i18n } = ctx;
  const formatMoney = (cents: number) => i18n.money(cents);
  const unit = (await ctx.data.units.fetchById(sale.unitId))!;
  const row = await saleRow(ctx.data, sale);
  const names: string[] = [];
  for (const i of sale.items) names.push(await itemName(ctx.data, i));
  const lines = sale.items
    .map((i, k) => `<tr><td>${escapeXml(names[k]!)}</td><td class="n">${i.quantity}</td><td class="n">${formatMoney(i.price)}</td><td class="n">${i.discount ? `−${formatMoney(i.discount)}` : ''}</td><td class="n">${formatMoney(i.price * i.quantity - i.discount)}</td></tr>`)
    .join('');
  const payments = sale.payments.map((p) => `<li>${i18n.t(`receipt.methods.${p.method}`)}${p.installments > 1 ? ` (${p.installments}x)` : ''}: ${formatMoney(p.amount)}</li>`).join('');
  return `<!doctype html><html lang="${i18n.locale}"><head><meta charset="utf-8"><title>${i18n.t('receipt.title', { id: sale.id })}</title><style>
body{font-family:Arial,sans-serif;font-size:13px;margin:16px auto;max-width:460px;padding:0 12px;color:#222}h1{font-size:16px;margin:0}table{width:100%;border-collapse:collapse;margin:12px 0}
td,th{padding:4px;border-bottom:1px solid #ddd;text-align:left}.n{text-align:right}.total{font-size:15px;font-weight:bold;text-align:right}.muted{color:#666}
</style></head><body><h1>Patas &amp; Cia — ${escapeXml(unit.name)}</h1><div class="muted">${escapeXml(unit.city)}/${escapeXml(unit.state)} · ${i18n.t('receipt.number', { id: sale.id })} · ${i18n.dateTime(sale.at)}</div>
<div>${i18n.t('receipt.seller', { name: escapeXml(row.sellerName) })}${row.customerName ? ` · ${i18n.t('receipt.customer', { name: escapeXml(row.customerName) })}` : ''}</div>
<table><thead><tr><th>${i18n.t('receipt.item')}</th><th class="n">${i18n.t('receipt.quantity')}</th><th class="n">${i18n.t('receipt.price')}</th><th class="n">${i18n.t('receipt.discount')}</th><th class="n">${i18n.t('receipt.subtotal')}</th></tr></thead><tbody>${lines}</tbody></table>
<div class="total">${i18n.t('receipt.total', { total: money(sale.total) })}</div><ul>${payments}</ul>${sale.status === 'cancelada' ? `<p><strong>${i18n.t('receipt.cancelled')}</strong></p>` : ''}
<p class="muted">${i18n.t('receipt.noFiscal')}</p></body></html>`;
}

/** Teto de linhas da exportação. */
export const SALE_EXPORT_LIMIT = 20_000;

/**
 * Vendas da consulta (`unidade`, `periodo` ou `de`/`ate`, `vendedor`, `forma`, `situacao`, `tutor`) e
 * a busca `q`; `sum` é o total das pagas, antes da busca.
 */
async function filteredSales(ctx: Ctx): Promise<{ rows: SaleSummary[]; sum: number }> {
  const unitId = queryId(ctx, 'unidade');
  if (unitId !== undefined) await assertUnit(ctx, unitId);
  const units = unitId === undefined ? ctx.user.unitIds : [unitId];
  const today = ctx.data.context.now().slice(0, 10);
  const period = queryChoice(ctx, 'periodo', SALE_PERIODS);
  const from = queryDate(ctx, 'de') ?? (period ? periodStart(period, today) : undefined);
  const to = queryDate(ctx, 'ate');
  const toNext = to ? addDays(to, 1) : undefined;
  const sellerId = queryId(ctx, 'vendedor');
  const method = queryChoice(ctx, 'forma', PAYMENT_METHODS);
  const status = queryChoice(ctx, 'situacao', ['rascunho', 'paga', 'cancelada'] as const);
  const customerId = queryId(ctx, 'tutor');
  // uma consulta por unidade, na ordem das unidades (a mesma de antes, que desempata a ordenação)
  const filtered: Sale[] = [];
  for (const u of units) {
    const criteria = new SaleCriteria().unitId().eq(u).at().ge(from).at().lt(toNext);
    if (sellerId !== undefined) criteria.sellerId().eq(sellerId);
    if (customerId !== undefined) criteria.customerId().eq(customerId);
    if (status) criteria.status().eq(status);
    else criteria.status().ne('rascunho');
    // a forma de pagamento está na lista `payments`: filtrada aqui
    for (const s of await ctx.data.sales.list(criteria)) if (!method || s.payments.some((p) => p.method === method)) filtered.push(s);
  }
  const rows: SaleSummary[] = [];
  for (const s of filtered) rows.push(await saleRow(ctx.data, s));
  const search = textFilter<SaleSummary>(ctx.query.get('q'), (r) => `${r.id} ${r.customerName} ${r.sellerName}`);
  const sum = rows.reduce((acc, r) => acc + (r.status === 'paga' ? r.total : 0), 0);
  return { rows: search ? rows.filter(search) : rows, sum };
}

export const salesRoutes: Route[] = [
  {
    method: 'GET',
    path: '/vendas',
    async run(ctx) {
      const { rows, sum } = await filteredSales(ctx);
      return { ...paginate(ctx, rows, SALE_SORT, [{ field: 'at', desc: true }]), sum };
    },
  },
  {
    // todas as linhas da consulta, ordenadas, para a apresentação montar o CSV (com teto)
    method: 'GET',
    path: '/vendas/exportacao',
    async run(ctx) {
      const { rows, sum } = await filteredSales(ctx);
      const terms = readSortParam(ctx.query.get('sort'), Object.keys(SALE_SORT));
      const sorted = sortBy(rows, terms.length ? terms : [{ field: 'at', desc: true }], SALE_SORT);
      return { items: sorted.slice(0, SALE_EXPORT_LIMIT), total: sorted.length, sum };
    },
  },
  {
    method: 'POST',
    path: '/vendas',
    profiles: SELLERS,
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      await assertUnit(ctx, unitId);
      const customerId = body['customerId'] === undefined || body['customerId'] === null ? null : int(body, 'customerId', { label: 'Cliente' });
      if (customerId !== null && !(await ctx.data.customers.fetchById(customerId))) throw invalid('sales.customerMissing');
      const sale = await ctx.data.sales.create({ unitId, cashId: null, sellerId: ctx.user.id, customerId, status: 'rascunho', items: [], payments: [], total: 0, at: ctx.data.context.now() });
      return created(await saleDetail(ctx, sale));
    },
  },
  { method: 'GET', path: '/vendas/:id', run: async (ctx) => saleDetail(ctx, await getSale(ctx)) },
  {
    method: 'PATCH',
    path: '/vendas/:id',
    profiles: SELLERS,
    async run(ctx) {
      const sale = await getSale(ctx);
      const body = await bodyOf(ctx);
      const status = oneOf(body, 'status', ['cancelada'] as const, { label: 'Situação', required: false });
      if (status === 'cancelada') {
        if (sale.status === 'cancelada') throw conflict('sales.alreadyCancelled');
        if (sale.status === 'paga') {
          if (ctx.user.profile !== 'gerente') throw forbidden('sales.cancelManagerOnly');
          for (const item of sale.items) {
            if (item.kind !== 'produto') continue;
            const level = await ctx.data.stock.fetchById({ productId: item.refId, unitId: sale.unitId });
            if (level) await ctx.data.stock.save({ ...level, quantity: level.quantity + item.quantity });
          }
          const fiado = sale.payments.filter((p) => p.method === 'fiado').reduce((s, p) => s + p.amount, 0);
          const customer = sale.customerId ? await ctx.data.customers.fetchById(sale.customerId) : null;
          if (fiado && customer) await ctx.data.customers.save({ ...customer, balance: customer.balance + fiado });
        }
        return saleDetail(ctx, await ctx.data.sales.save({ ...sale, status: 'cancelada' }));
      }
      if (sale.status !== 'rascunho') throw conflict('sales.draftOnly');
      let { items, customerId } = sale;
      if (body['items'] !== undefined) items = await readItems(ctx, body, sale.items);
      if (body['customerId'] !== undefined) {
        customerId = body['customerId'] === null ? null : int(body, 'customerId', { label: 'Cliente' });
        if (customerId !== null && !(await ctx.data.customers.fetchById(customerId))) throw invalid('sales.customerMissing');
      }
      return saleDetail(ctx, await ctx.data.sales.save({ ...sale, items, customerId, total: totalOf(items) }));
    },
  },
  {
    method: 'POST',
    path: '/vendas/:id/pagamentos',
    profiles: SELLERS,
    async run(ctx) {
      const sale = await getSale(ctx);
      if (sale.status !== 'rascunho') throw conflict('sales.alreadyClosed');
      if (!sale.items.length) throw invalid('sales.noItems');
      const body = await bodyOf(ctx);
      const payments = objects(body, 'payments', { label: 'Pagamentos' }).map((o) => {
        const method = oneOf(o, 'method', PAYMENT_METHODS, { label: 'Forma de pagamento' });
        const amount = int(o, 'amount', { label: 'Valor', min: 1 });
        const installments = int(o, 'installments', { label: 'Parcelas', min: 1, max: 12, required: false }) ?? 1;
        if (installments > 1 && method !== 'credito') throw invalid('sales.installmentsCredit');
        return { method, amount, installments };
      });
      if (!payments.length) throw invalid('sales.paymentRequired');
      const paid = payments.reduce((s, p) => s + p.amount, 0);
      if (paid !== sale.total) throw invalid('sales.paymentSum', { paid: money(paid), total: money(sale.total) });
      const customer = sale.customerId ? await ctx.data.customers.fetchById(sale.customerId) : null;
      if (payments.some((p) => p.method === 'fiado') && !customer) throw invalid('sales.creditNeedsCustomer');
      const today = ctx.data.context.now().slice(0, 10);
      const register = await openRegister(ctx, sale.unitId, today);
      if (!register) throw conflict('sales.registerClosed');
      for (const item of sale.items) {
        if (item.kind !== 'produto') continue;
        const level = await ctx.data.stock.fetchById({ productId: item.refId, unitId: sale.unitId });
        if (!level || level.quantity < item.quantity) throw conflict('sales.stockShort', { item: await itemName(ctx.data, item), quantity: level?.quantity ?? 0 });
      }
      const card = payments.some((p) => p.method === 'credito' || p.method === 'debito');
      // simulação: cartão com valor terminado em 13 centavos é recusado
      const declined = card && payments.some((p) => (p.method === 'credito' || p.method === 'debito') && p.amount % 100 === 13);
      const duration = card ? 1800 + Math.round(Math.random() * 1700) : 500;
      if (declined) {
        const task = ctx.server.startTask('pagamento', duration, { saleId: sale.id, status: 'rascunho' }, msg('sales.cardDeclined'));
        return new Response(JSON.stringify({ taskId: task.id }), { status: 202, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
      }
      // aplica já (F5 no meio não perde a venda); a tarefa só simula a espera da autorização
      for (const item of sale.items) {
        if (item.kind !== 'produto') continue;
        const level = (await ctx.data.stock.fetchById({ productId: item.refId, unitId: sale.unitId }))!;
        await ctx.data.stock.save({ ...level, quantity: level.quantity - item.quantity });
      }
      const fiado = payments.filter((p) => p.method === 'fiado').reduce((s, p) => s + p.amount, 0);
      if (fiado && customer) await ctx.data.customers.save({ ...customer, balance: customer.balance - fiado });
      await ctx.data.sales.save({ ...sale, status: 'paga', payments, cashId: register.id, at: ctx.data.context.now() });
      // a tarefa não grava nada ao concluir (só guarda o resultado): a venda já está paga nesta transação
      const task = ctx.server.startTask('pagamento', duration, { saleId: sale.id, status: 'paga' });
      return new Response(JSON.stringify({ taskId: task.id }), { status: 202, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    },
  },
  { method: 'GET', path: '/vendas/:id/recibo', run: async (ctx) => text(await receiptHtml(ctx, await getSale(ctx)), 'text/html') },

  {
    method: 'GET',
    path: '/caixas',
    async run(ctx) {
      const unitId = queryId(ctx, 'unidade') ?? ctx.user.unitIds[0]!;
      await assertUnit(ctx, unitId);
      const date = queryDate(ctx, 'data');
      const since = addDays(ctx.data.context.now().slice(0, 10), -30);
      const criteria = new CashRegisterCriteria().unitId().eq(unitId);
      if (date) criteria.date().eq(date);
      else criteria.date().ge(since);
      const registers = (await ctx.data.cashRegisters.list(criteria)).sort((a, b) => b.date.localeCompare(a.date));
      const rows = [];
      for (const r of registers) rows.push(await cashRow(ctx, r));
      return rows;
    },
  },
  { method: 'GET', path: '/caixas/:id', run: async (ctx) => cashRow(ctx, await getRegister(ctx)) },
  {
    method: 'POST',
    path: '/caixas',
    profiles: ['gerente', 'caixa'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      await assertUnit(ctx, unitId);
      const date = ctx.data.context.now().slice(0, 10);
      if ((await ctx.data.cashRegisters.count(new CashRegisterCriteria().unitId().eq(unitId).date().eq(date))) > 0) throw conflict('sales.registerAlreadyOpen');
      const opening = int(body, 'opening', { label: 'Abertura', min: 0, max: 10_000_000 });
      return created(await cashRow(ctx, await ctx.data.cashRegisters.create({ unitId, date, opening, movements: [], closing: null, difference: null })));
    },
  },
  {
    method: 'POST',
    path: '/caixas/:id/movimentos',
    profiles: ['gerente', 'caixa'],
    async run(ctx) {
      const register = await getRegister(ctx);
      if (register.closing !== null) throw conflict('sales.registerAlreadyClosed');
      const body = await bodyOf(ctx);
      const kind = oneOf(body, 'kind', ['sangria', 'suprimento'] as const, { label: 'Tipo' });
      const amount = int(body, 'amount', { label: 'Valor', min: 1, max: 10_000_000 });
      if (kind === 'sangria' && amount > (await cashRow(ctx, register)).expected) throw conflict('sales.withdrawalTooHigh');
      const note = str(body, 'note', { label: 'Observação', required: false, max: 200 }) ?? '';
      return created(await cashRow(ctx, await ctx.data.cashRegisters.save({ ...register, movements: [...register.movements, { kind, amount, at: ctx.data.context.now(), note }] })));
    },
  },
  {
    method: 'POST',
    path: '/caixas/:id/fechamento',
    profiles: ['gerente', 'caixa'],
    async run(ctx) {
      const register = await getRegister(ctx);
      if (register.closing !== null) throw conflict('sales.registerAlreadyClosed');
      const body = await bodyOf(ctx);
      const counted = int(body, 'counted', { label: 'Valor contado', min: 0, max: 100_000_000 });
      const drafts = await ctx.data.sales.count(
        new SaleCriteria().unitId().eq(register.unitId).status().eq('rascunho').at().ge(register.date).at().lt(addDays(register.date, 1)),
      );
      // código próprio: o cliente pede a confirmação ("force") por ele, sem ler o texto, que vem no idioma de quem pede
      if (drafts && body['force'] !== true) throw new HttpError(409, 'vendas_em_rascunho', msg('sales.draftsPending', { count: drafts }));
      const expected = (await cashRow(ctx, register)).expected;
      return cashRow(ctx, await ctx.data.cashRegisters.save( { ...register, closing: counted, difference: counted - expected }));
    },
  },
];

