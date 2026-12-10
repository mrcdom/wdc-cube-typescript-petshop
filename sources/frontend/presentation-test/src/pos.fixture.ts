/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Dados e dublês dos testes do PDV: serviços, produtos, rascunhos e o servidor de vendas em memória.
 */
import { ApiError, type Service } from 'petshop-frontend-presentation/domain';
import { type PosProductHit } from 'petshop-frontend-presentation/pos';
import type { SaleDetail } from 'petshop-frontend-presentation/sales';
import {
  PaymentAuthorize,
  SaleCreate,
  SaleGet,
  SaleReceiptGet,
  SaleUpdate,
  ServiceQuery,
  TaskGet,
  type SaleItemInput,
  type SalePayment,
  type TaskStatus,
} from 'petshop-shared-api';
import { vi } from 'vitest';
import { mockAction, sessionOf, startPetshop, type Harness } from './harness';

export const SERVICES: Service[] = [
  { id: 1, category: 'banho', name: 'Banho', minutes: 60, prices: { P: 4000, M: 5000, G: 6500, GG: 8000 }, color: '#4da3ff' },
  { id: 2, category: 'tosa', name: 'Tosa higiênica', minutes: 40, prices: { P: 3000, M: 3500, G: 4500, GG: 5500 }, color: '#f59e0b' },
  { id: 3, category: 'hospedagem', name: 'Diária de hotel', minutes: 1440, prices: { P: 9000, M: 10000, G: 12000, GG: 14000 }, color: '#888' },
];

export function product(id: number, name: string, price: number, stock = 10, ean = `789${id}`): PosProductHit {
  return { id, name, sku: `SKU${id}`, ean, price, stock, active: true, categoryName: 'Ração' };
}

export function draft(id: number, items: SaleDetail['items'] = [], status: SaleDetail['status'] = 'rascunho'): SaleDetail {
  const total = items.reduce((sum, item) => sum + item.subtotal, 0);
  return {
    id,
    unitId: 1,
    cashId: null,
    sellerId: 1,
    customerId: null,
    status,
    items,
    payments: status === 'paga' ? [{ method: 'pix', amount: total, installments: 1 }] : [],
    total,
    at: '2026-12-04T10:00',
    sellerName: 'Ana Ribeiro',
    customerName: '',
    unitName: 'São Paulo',
    itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
    methods: status === 'paga' ? ['pix'] : [],
  };
}

export const RACAO = { kind: 'produto' as const, refId: 7, quantity: 2, price: 12990, discount: 0, name: 'Ração Adultos 15 kg', subtotal: 25980 };

/** Monta o servidor do PDV: catálogo de serviços e um rascunho que guarda o que recebe. */
export function buildServer(initial?: SaleDetail) {
  let current = initial;
  mockAction(ServiceQuery, () => ({ services: SERVICES }));
  const get = vi.fn(async (id: number): Promise<SaleDetail> => {
    if (!current || current.id !== id) throw new ApiError(404, { code: 'nao_encontrado', message: 'Venda não encontrada.' });
    return current;
  });
  const create = vi.fn(async (_unitId: number, _customerId: number | undefined): Promise<SaleDetail> => (current = draft(99)));
  const update = vi.fn(async (id: number, change: { items?: readonly SaleItemInput[]; customerId?: number | null }): Promise<SaleDetail> => {
    const items = (change.items ?? current!.items).map((item, index) => {
      const known =
        item.kind === 'produto' ? { price: 12990, name: 'Ração Adultos 15 kg' } : { price: SERVICES.find((s) => s.id === item.refId)!.prices.M, name: 'Banho' };
      const before = current!.items[index];
      const price = before && before.refId === item.refId ? before.price : known.price;
      return {
        kind: item.kind,
        refId: item.refId,
        quantity: item.quantity,
        discount: item.discount,
        price,
        name: known.name,
        subtotal: price * item.quantity - item.discount,
      };
    });
    current = { ...draft(id, items), customerId: change.customerId === undefined ? current!.customerId : change.customerId };
    return current;
  });
  const cancel = vi.fn(async (id: number): Promise<SaleDetail> => ({ ...draft(id, current?.items ?? []), status: 'cancelada' }));
  const pay = vi.fn(async (_id: number, _payments: readonly SalePayment[]) => ({ taskId: 7 }));
  const task = vi.fn(async (id: number): Promise<TaskStatus> => ({ id, kind: 'pagamento', progress: 1, done: true, result: { saleId: 15, status: 'paga' } }));
  const receipt = vi.fn(async (_id: number) => '<html></html>');
  // as ações do PDV, com os parâmetros de cada uma passados às funções acima (que os testes conferem)
  const idOf = (action: { pathParams: Record<string, unknown> }) => action.pathParams['id'] as number;
  mockAction(SaleGet, async (action) => ({ sale: await get(idOf(action)) }));
  mockAction(SaleCreate, async (action) => {
    const body = action.body as SaleCreate.Fields;
    return { sale: await create(body.unitId, body.customerId ?? undefined) };
  });
  mockAction(SaleUpdate, async (action) => {
    const body = action.body as SaleUpdate.Fields;
    if (body.status === 'cancelada') return { sale: await cancel(idOf(action)) };
    return { sale: await update(idOf(action), body) };
  });
  mockAction(PaymentAuthorize, async (action) => pay(idOf(action), (action.body as PaymentAuthorize.Fields).payments));
  mockAction(TaskGet, async (action) => ({ task: await task(idOf(action)) }));
  mockAction(SaleReceiptGet, async (action) => ({ receipt: { content: new Blob([await receipt(idOf(action))]), contentType: 'text/html' } }));
  return { get, create, update, cancel, pay, task, receipt, sale: () => current, setSale: (sale: SaleDetail) => (current = sale) };
}

/** O servidor do teste em curso (os testes que não guardam o de `fakeServer` o alcançam por aqui). */
export let lastServer: ReturnType<typeof buildServer>;

export function fakeServer(initial?: SaleDetail) {
  lastServer = buildServer(initial);
  return lastServer;
}

export async function start(location: string): Promise<Harness> {
  return startPetshop(location, { session: sessionOf('caixa') });
}
