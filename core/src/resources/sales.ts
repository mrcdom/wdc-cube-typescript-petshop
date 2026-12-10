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
import { legacyAssertUnit, bodyOf, idParam, queryChoice, queryDate, queryId, type Ctx, type Route } from '../route';
import { cashOf, expectedCash, totalOf } from '../seed/sales';
import { stockKey } from '../data/schema';
import { addDays } from '../util/dates';
import { escapeXml } from '../util/text';
import { int, objects, oneOf, str } from '../validate';
import { itemName, saleRow } from './shared';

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

function getSale(ctx: Ctx): Sale {
  const sale = ctx.db.c('vendas').get(idParam(ctx));
  if (!sale || !ctx.user.unitIds.includes(sale.unitId)) throw notFound('sale');
  return sale;
}

function saleDetail(ctx: Ctx, sale: Sale) {
  return { ...saleRow(ctx.db, sale), items: sale.items.map((i) => ({ ...i, name: itemName(ctx.db, i), subtotal: i.price * i.quantity - i.discount })) };
}

/**
 * Itens do corpo, com o preço do catálogo. O de um serviço depende do porte (`size`); sem porte, o
 * serviço que já estava na mesma posição da venda mantém o preço que tinha — o porte não é guardado
 * no item, e o PDV reenvia a lista inteira a cada mudança.
 */
function readItems(ctx: Ctx, body: Record<string, unknown>, current: Sale['items'] = []): Sale['items'] {
  return objects(body, 'items', { label: 'Itens' }).map((o, index) => {
    const kind = oneOf(o, 'kind', ['produto', 'servico'] as const, { label: 'Tipo do item' });
    const refId = int(o, 'refId', { label: 'Item' });
    const quantity = int(o, 'quantity', { label: 'Quantidade', min: 1, max: 999 });
    let price: number;
    if (kind === 'produto') {
      const product = ctx.db.c('produtos').get(refId);
      if (!product || !product.active) throw invalid('sales.productMissing');
      price = product.price;
    } else {
      const service = ctx.db.c('servicos').get(refId);
      if (!service) throw invalid('sales.serviceMissing');
      const size = oneOf(o, 'size', SIZES, { label: 'Porte', required: false });
      const before = current[index];
      const kept = !size && before?.kind === 'servico' && before.refId === refId ? before : undefined;
      price = kept ? kept.price : service.prices[size ?? 'M'];
    }
    const discount = int(o, 'discount', { label: 'Desconto', min: 0, required: false }) ?? 0;
    if (discount > price * quantity) throw invalid('sales.discountTooHigh');
    return { kind, refId, quantity, price, discount };
  });
}

/** Caixa aberto da unidade no dia. */
function openRegister(ctx: Ctx, unitId: number, date: string): CashRegister | undefined {
  return ctx.db.c('caixas').by('unitId', unitId).find((r) => r.date === date && r.closing === null);
}

/** Caixa com os totais do dia. */
function cashRow(ctx: Ctx, register: CashRegister) {
  const sales = ctx.db.c('vendas').by('cashId', register.id);
  const byMethod = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, 0])) as Record<PaymentMethod, number>;
  let saleCount = 0;
  let cashIn = 0;
  for (const sale of sales) {
    if (sale.status !== 'paga') continue;
    saleCount++;
    cashIn += cashOf(sale);
    for (const p of sale.payments) byMethod[p.method] += p.amount;
  }
  return { ...register, unitName: ctx.db.c('unidades').get(register.unitId)?.name ?? '', saleCount, byMethod, cashSales: cashIn, expected: expectedCash(register, cashIn) };
}

function getRegister(ctx: Ctx): CashRegister {
  const register = ctx.db.c('caixas').get(idParam(ctx));
  if (!register || !ctx.user.unitIds.includes(register.unitId)) throw notFound('register');
  return register;
}

/** O recibo em HTML, no idioma do pedido (os dados — unidade, itens, pessoas — ficam como estão). */
function receiptHtml(ctx: Ctx, sale: Sale): string {
  const { i18n } = ctx;
  const formatMoney = (cents: number) => i18n.money(cents);
  const unit = ctx.db.c('unidades').get(sale.unitId)!;
  const row = saleRow(ctx.db, sale);
  const lines = sale.items
    .map((i) => `<tr><td>${escapeXml(itemName(ctx.db, i))}</td><td class="n">${i.quantity}</td><td class="n">${formatMoney(i.price)}</td><td class="n">${i.discount ? `−${formatMoney(i.discount)}` : ''}</td><td class="n">${formatMoney(i.price * i.quantity - i.discount)}</td></tr>`)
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
function filteredSales(ctx: Ctx): { rows: SaleSummary[]; sum: number } {
  const unitId = queryId(ctx, 'unidade');
  if (unitId !== undefined) legacyAssertUnit(ctx, unitId);
  const units = unitId === undefined ? ctx.user.unitIds : [unitId];
  const today = ctx.server.now().slice(0, 10);
  const period = queryChoice(ctx, 'periodo', SALE_PERIODS);
  const from = queryDate(ctx, 'de') ?? (period ? periodStart(period, today) : undefined);
  const to = queryDate(ctx, 'ate');
  const toNext = to ? addDays(to, 1) : undefined;
  const sellerId = queryId(ctx, 'vendedor');
  const method = queryChoice(ctx, 'forma', PAYMENT_METHODS);
  const status = queryChoice(ctx, 'situacao', ['rascunho', 'paga', 'cancelada'] as const);
  const customerId = queryId(ctx, 'tutor');
  const filtered = units
    .flatMap((u) => ctx.db.c('vendas').by('unitId', u))
    .filter(
      (s) =>
        (!from || s.at >= from) &&
        (!toNext || s.at < toNext) &&
        (sellerId === undefined || s.sellerId === sellerId) &&
        (customerId === undefined || s.customerId === customerId) &&
        (!method || s.payments.some((p) => p.method === method)) &&
        (status ? s.status === status : s.status !== 'rascunho'),
    );
  const rows = filtered.map((s) => saleRow(ctx.db, s));
  const search = textFilter<SaleSummary>(ctx.query.get('q'), (r) => `${r.id} ${r.customerName} ${r.sellerName}`);
  const sum = rows.reduce((acc, r) => acc + (r.status === 'paga' ? r.total : 0), 0);
  return { rows: search ? rows.filter(search) : rows, sum };
}

export const salesRoutes: Route[] = [
  {
    method: 'GET',
    path: '/vendas',
    run(ctx) {
      const { rows, sum } = filteredSales(ctx);
      return { ...paginate(ctx, rows, SALE_SORT, [{ field: 'at', desc: true }]), sum };
    },
  },
  {
    // todas as linhas da consulta, ordenadas, para a apresentação montar o CSV (com teto)
    method: 'GET',
    path: '/vendas/exportacao',
    run(ctx) {
      const { rows, sum } = filteredSales(ctx);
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
      legacyAssertUnit(ctx, unitId);
      const customerId = body['customerId'] === undefined || body['customerId'] === null ? null : int(body, 'customerId', { label: 'Cliente' });
      if (customerId !== null && !ctx.db.c('tutores').get(customerId)) throw invalid('sales.customerMissing');
      const sale = ctx.db.insert('vendas', { unitId, cashId: null, sellerId: ctx.user.id, customerId, status: 'rascunho', items: [], payments: [], total: 0, at: ctx.server.now() });
      return created(saleDetail(ctx, sale));
    },
  },
  { method: 'GET', path: '/vendas/:id', run: (ctx) => saleDetail(ctx, getSale(ctx)) },
  {
    method: 'PATCH',
    path: '/vendas/:id',
    profiles: SELLERS,
    async run(ctx) {
      const sale = getSale(ctx);
      const body = await bodyOf(ctx);
      const status = oneOf(body, 'status', ['cancelada'] as const, { label: 'Situação', required: false });
      if (status === 'cancelada') {
        if (sale.status === 'cancelada') throw conflict('sales.alreadyCancelled');
        if (sale.status === 'paga') {
          if (ctx.user.profile !== 'gerente') throw forbidden('sales.cancelManagerOnly');
          for (const item of sale.items) {
            if (item.kind !== 'produto') continue;
            const level = ctx.db.c('estoque').get(stockKey(item.refId, sale.unitId));
            if (level) ctx.db.put('estoque', { ...level, quantity: level.quantity + item.quantity });
          }
          const fiado = sale.payments.filter((p) => p.method === 'fiado').reduce((s, p) => s + p.amount, 0);
          const customer = sale.customerId ? ctx.db.c('tutores').get(sale.customerId) : undefined;
          if (fiado && customer) ctx.db.put('tutores', { ...customer, balance: customer.balance + fiado });
        }
        return saleDetail(ctx, ctx.db.put('vendas', { ...sale, status: 'cancelada' }));
      }
      if (sale.status !== 'rascunho') throw conflict('sales.draftOnly');
      let { items, customerId } = sale;
      if (body['items'] !== undefined) items = readItems(ctx, body, sale.items);
      if (body['customerId'] !== undefined) {
        customerId = body['customerId'] === null ? null : int(body, 'customerId', { label: 'Cliente' });
        if (customerId !== null && !ctx.db.c('tutores').get(customerId)) throw invalid('sales.customerMissing');
      }
      return saleDetail(ctx, ctx.db.put('vendas', { ...sale, items, customerId, total: totalOf(items) }));
    },
  },
  {
    method: 'POST',
    path: '/vendas/:id/pagamentos',
    profiles: SELLERS,
    async run(ctx) {
      const sale = getSale(ctx);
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
      const customer = sale.customerId ? ctx.db.c('tutores').get(sale.customerId) : undefined;
      if (payments.some((p) => p.method === 'fiado') && !customer) throw invalid('sales.creditNeedsCustomer');
      const today = ctx.server.now().slice(0, 10);
      const register = openRegister(ctx, sale.unitId, today);
      if (!register) throw conflict('sales.registerClosed');
      for (const item of sale.items) {
        if (item.kind !== 'produto') continue;
        const level = ctx.db.c('estoque').get(stockKey(item.refId, sale.unitId));
        if (!level || level.quantity < item.quantity) throw conflict('sales.stockShort', { item: itemName(ctx.db, item), quantity: level?.quantity ?? 0 });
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
        const level = ctx.db.c('estoque').get(stockKey(item.refId, sale.unitId))!;
        ctx.db.put('estoque', { ...level, quantity: level.quantity - item.quantity });
      }
      const fiado = payments.filter((p) => p.method === 'fiado').reduce((s, p) => s + p.amount, 0);
      if (fiado && customer) ctx.db.put('tutores', { ...customer, balance: customer.balance - fiado });
      ctx.db.put('vendas', { ...sale, status: 'paga', payments, cashId: register.id, at: ctx.server.now() });
      const task = ctx.server.startTask('pagamento', duration, { saleId: sale.id, status: 'paga' });
      return new Response(JSON.stringify({ taskId: task.id }), { status: 202, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    },
  },
  { method: 'GET', path: '/vendas/:id/recibo', run: (ctx) => text(receiptHtml(ctx, getSale(ctx)), 'text/html') },

  {
    method: 'GET',
    path: '/caixas',
    run(ctx) {
      const unitId = queryId(ctx, 'unidade') ?? ctx.user.unitIds[0]!;
      legacyAssertUnit(ctx, unitId);
      const date = queryDate(ctx, 'data');
      const since = addDays(ctx.server.now().slice(0, 10), -30);
      return ctx.db
        .c('caixas')
        .by('unitId', unitId)
        .filter((r) => (date ? r.date === date : r.date >= since))
        .sort((a, b) => b.date.localeCompare(a.date))
        .map((r) => cashRow(ctx, r));
    },
  },
  { method: 'GET', path: '/caixas/:id', run: (ctx) => cashRow(ctx, getRegister(ctx)) },
  {
    method: 'POST',
    path: '/caixas',
    profiles: ['gerente', 'caixa'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      legacyAssertUnit(ctx, unitId);
      const date = ctx.server.now().slice(0, 10);
      if (ctx.db.c('caixas').by('unitId', unitId).some((r) => r.date === date)) throw conflict('sales.registerAlreadyOpen');
      const opening = int(body, 'opening', { label: 'Abertura', min: 0, max: 10_000_000 });
      return created(cashRow(ctx, ctx.db.insert('caixas', { unitId, date, opening, movements: [], closing: null, difference: null })));
    },
  },
  {
    method: 'POST',
    path: '/caixas/:id/movimentos',
    profiles: ['gerente', 'caixa'],
    async run(ctx) {
      const register = getRegister(ctx);
      if (register.closing !== null) throw conflict('sales.registerAlreadyClosed');
      const body = await bodyOf(ctx);
      const kind = oneOf(body, 'kind', ['sangria', 'suprimento'] as const, { label: 'Tipo' });
      const amount = int(body, 'amount', { label: 'Valor', min: 1, max: 10_000_000 });
      if (kind === 'sangria' && amount > cashRow(ctx, register).expected) throw conflict('sales.withdrawalTooHigh');
      const note = str(body, 'note', { label: 'Observação', required: false, max: 200 }) ?? '';
      return created(cashRow(ctx, ctx.db.put('caixas', { ...register, movements: [...register.movements, { kind, amount, at: ctx.server.now(), note }] })));
    },
  },
  {
    method: 'POST',
    path: '/caixas/:id/fechamento',
    profiles: ['gerente', 'caixa'],
    async run(ctx) {
      const register = getRegister(ctx);
      if (register.closing !== null) throw conflict('sales.registerAlreadyClosed');
      const body = await bodyOf(ctx);
      const counted = int(body, 'counted', { label: 'Valor contado', min: 0, max: 100_000_000 });
      const drafts = ctx.db.c('vendas').by('unitId', register.unitId).filter((s) => s.status === 'rascunho' && s.at.startsWith(register.date));
      // código próprio: o cliente pede a confirmação ("force") por ele, sem ler o texto, que vem no idioma de quem pede
      if (drafts.length && body['force'] !== true) throw new HttpError(409, 'vendas_em_rascunho', msg('sales.draftsPending', { count: drafts.length }));
      const expected = cashRow(ctx, register).expected;
      return cashRow(ctx, ctx.db.put('caixas', { ...register, closing: counted, difference: counted - expected }));
    },
  },
];

