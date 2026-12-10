/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Leituras e mapeamentos comuns do assunto `sales`, usados por mais de um Resource: achar a venda (404), o detalhe
 * com os itens, os itens do corpo com o preço do catálogo, os períodos e a consulta da lista e da exportação. O que é de
 * uma ação só fica no Resource dela.
 */
import { PAYMENT_METHODS, SALE_PERIODS, SaleErrors, type QueryValue, type Sale, type SaleDetail, type SalePeriod, type SaleSummary } from 'petshop-api';
import { SIZES } from 'petshop-contract';
import { SaleCriteria } from '../../data/criteria';
import { fail } from '../../rest/resource';
import type { Sortable } from '../../query';
import { textFilter } from '../../query';
import { assertUnit, queryChoice, queryDate, queryId, type Caller, type Ctx } from '../../route';
import { addDays } from '../../util/dates';
import { int, objects, oneOf } from '../../validate';
import { itemName, saleRow, saleRows } from '../shared-data';

export { SALE_PERIODS };

/** Campos ordenáveis da lista e da exportação. */
export const SALE_SORT: Sortable<SaleSummary> = {
  id: (r) => r.id,
  at: (r) => r.at,
  total: (r) => r.total,
  sellerName: (r) => r.sellerName,
  customerName: (r) => r.customerName,
  unitName: (r) => r.unitName,
  itemCount: (r) => r.itemCount,
  status: (r) => r.status,
};

/** Teto de linhas da exportação. */
export const SALE_EXPORT_LIMIT = 20_000;

/** Primeiro dia (inclusive) de um período terminando hoje. */
export function periodStart(period: SalePeriod, today: string): string {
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

/**
 * Os parâmetros da consulta da ação como o `Ctx` dos ajudantes de consulta (`queryId`, `paginate`...), que só leem
 * `query`: o texto do pedido no worker, os valores dos métodos fluentes no Nest (os dois viram texto aqui).
 */
export function queryContext(params: Record<string, QueryValue>): Ctx {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) query.append(key, String(item));
  }
  return { query } as Ctx;
}

/** A venda de uma unidade do usuário; senão, 404. */
export async function findSale(caller: Caller, id: number): Promise<Sale> {
  const sale = await caller.data.sales.fetchById(id);
  if (!sale || !caller.user.unitIds.includes(sale.unitId)) throw fail(SaleErrors.NotFound, 'notFound.sale');
  return sale;
}

/** A venda com os itens (nome e subtotal). */
export async function saleDetail(caller: Caller, sale: Sale): Promise<SaleDetail> {
  const items = [];
  for (const i of sale.items) items.push({ ...i, name: await itemName(caller.data, i), subtotal: i.price * i.quantity - i.discount });
  return { ...(await saleRow(caller.data, sale)), items };
}

/** O cliente do corpo (`customerId`): `null` sem cliente; inexistente, 422. */
export async function readCustomerId(caller: Caller, body: Record<string, unknown>): Promise<number | null> {
  const customerId = body['customerId'] === undefined || body['customerId'] === null ? null : int(body, 'customerId', { label: 'Cliente' });
  if (customerId !== null && !(await caller.data.customers.fetchById(customerId))) throw fail(SaleErrors.CustomerMissing, 'sales.customerMissing');
  return customerId;
}

/**
 * Itens do corpo, com o preço do catálogo. O de um serviço depende do porte (`size`); sem porte, o serviço que já
 * estava na mesma posição da venda mantém o preço que tinha — o porte não é guardado no item, e o PDV reenvia a lista
 * inteira a cada mudança.
 */
export async function readItems(caller: Caller, body: Record<string, unknown>, current: Sale['items'] = []): Promise<Sale['items']> {
  const result: Sale['items'] = [];
  for (const [index, o] of objects(body, 'items', { label: 'Itens' }).entries()) {
    const kind = oneOf(o, 'kind', ['produto', 'servico'] as const, { label: 'Tipo do item' });
    const refId = int(o, 'refId', { label: 'Item' });
    const quantity = int(o, 'quantity', { label: 'Quantidade', min: 1, max: 999 });
    let price: number;
    if (kind === 'produto') {
      const product = await caller.data.products.fetchById(refId);
      if (!product || !product.active) throw fail(SaleErrors.ProductMissing, 'sales.productMissing');
      price = product.price;
    } else {
      const service = await caller.data.services.fetchById(refId);
      if (!service) throw fail(SaleErrors.ServiceMissing, 'sales.serviceMissing');
      const size = oneOf(o, 'size', SIZES, { label: 'Porte', required: false });
      const before = current[index];
      const kept = !size && before?.kind === 'servico' && before.refId === refId ? before : undefined;
      price = kept ? kept.price : service.prices[size ?? 'M'];
    }
    const discount = int(o, 'discount', { label: 'Desconto', min: 0, required: false }) ?? 0;
    if (discount > price * quantity) throw fail(SaleErrors.DiscountTooHigh, 'sales.discountTooHigh');
    result.push({ kind, refId, quantity, price, discount });
  }
  return result;
}

/**
 * Vendas da consulta (`unidade`, `periodo` ou `de`/`ate`, `vendedor`, `forma`, `situacao`, `tutor`) e a busca `q`;
 * `sum` é o total das pagas, antes da busca.
 */
export async function filteredSales(caller: Caller, ctx: Ctx): Promise<{ rows: SaleSummary[]; sum: number }> {
  const unitId = queryId(ctx, 'unidade');
  if (unitId !== undefined) await assertUnit(caller, unitId);
  const units = unitId === undefined ? caller.user.unitIds : [unitId];
  const today = caller.data.context.now().slice(0, 10);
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
    for (const s of await caller.data.sales.list(criteria)) if (!method || s.payments.some((p) => p.method === method)) filtered.push(s);
  }
  const rows = await saleRows(caller.data, filtered);
  const search = textFilter<SaleSummary>(ctx.query.get('q'), (r) => `${r.id} ${r.customerName} ${r.sellerName}`);
  const sum = rows.reduce((acc, r) => acc + (r.status === 'paga' ? r.total : 0), 0);
  return { rows: search ? rows.filter(search) : rows, sum };
}
