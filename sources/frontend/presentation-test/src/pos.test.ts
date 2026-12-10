/*
 * PDV: o carrinho em rascunho no servidor (o endereço leva só o número), a busca, o pagamento com
 * autorização lenta, o recibo e o fluxo "vender" com F5 no meio.
 */
import { CustomerQuery } from 'petshop-shared-api';
import { ApiError, type Service } from 'petshop-frontend-presentation/domain';
import { PosPaymentScope, PosReceiptScope, PosScope, type PosProductHit } from 'petshop-frontend-presentation/pos';
import type { SaleDetail } from 'petshop-frontend-presentation/sales';
import { PaymentAuthorize, ProductQuery, SaleCreate, SaleGet, SaleReceiptGet, SaleUpdate, ServiceQuery, TaskGet, type ProductRow, type SaleItemInput, type SalePayment, type TaskStatus } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdAction, mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

const SERVICES: Service[] = [
  { id: 1, category: 'banho', name: 'Banho', minutes: 60, prices: { P: 4000, M: 5000, G: 6500, GG: 8000 }, color: '#4da3ff' },
  { id: 2, category: 'tosa', name: 'Tosa higiênica', minutes: 40, prices: { P: 3000, M: 3500, G: 4500, GG: 5500 }, color: '#f59e0b' },
  { id: 3, category: 'hospedagem', name: 'Diária de hotel', minutes: 1440, prices: { P: 9000, M: 10000, G: 12000, GG: 14000 }, color: '#888' },
];

function product(id: number, name: string, price: number, stock = 10, ean = `789${id}`): PosProductHit {
  return { id, name, sku: `SKU${id}`, ean, price, stock, active: true, categoryName: 'Ração' };
}

function draft(id: number, items: SaleDetail['items'] = [], status: SaleDetail['status'] = 'rascunho'): SaleDetail {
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

const RACAO = { kind: 'produto' as const, refId: 7, quantity: 2, price: 12990, discount: 0, name: 'Ração Adultos 15 kg', subtotal: 25980 };

/** Monta o servidor do PDV: catálogo de serviços e um rascunho que guarda o que recebe. */
function buildServer(initial?: SaleDetail) {
  let current = initial;
  mockAction(ServiceQuery, () => ({ services: SERVICES }));
  const get = vi.fn(async (id: number): Promise<SaleDetail> => {
    if (!current || current.id !== id) throw new ApiError(404, { code: 'nao_encontrado', message: 'Venda não encontrada.' });
    return current;
  });
  const create = vi.fn(async (_unitId: number, _customerId: number | undefined): Promise<SaleDetail> => (current = draft(99)));
  const update = vi.fn(async (id: number, change: { items?: readonly SaleItemInput[]; customerId?: number | null }): Promise<SaleDetail> => {
    const items = (change.items ?? current!.items).map((item, index) => {
      const known = item.kind === 'produto' ? { price: 12990, name: 'Ração Adultos 15 kg' } : { price: SERVICES.find((s) => s.id === item.refId)!.prices.M, name: 'Banho' };
      const before = current!.items[index];
      const price = before && before.refId === item.refId ? before.price : known.price;
      return { kind: item.kind, refId: item.refId, quantity: item.quantity, discount: item.discount, price, name: known.name, subtotal: price * item.quantity - item.discount };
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
let lastServer: ReturnType<typeof buildServer>;

function fakeServer(initial?: SaleDetail) {
  lastServer = buildServer(initial);
  return lastServer;
}

async function start(location: string): Promise<Harness> {
  return startPetshop(location, { session: sessionOf('caixa') });
}

describe('PDV: o carrinho', () => {
  it('um link com a venda em rascunho reabre o carrinho (F5)', async () => {
    const server = fakeServer(draft(15, [RACAO]));
    const h = await start('/loja/pdv?pva=15');
    const pos = screenOf(h) as PosScope;
    expect(pos).toBeInstanceOf(PosScope);
    expect(h.history.token).toBe('/loja/pdv?pva=15');
    expect(pos.lines.map((line) => [line.name, line.quantity, line.subtotalLabel])).toEqual([['Ração Adultos 15 kg', 2, 'R$ 259,80']]);
    expect(pos.totalLabel).toBe('R$ 259,80');
    expect(pos.canCheckout).toBe(true);
    expect(server.get).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('o primeiro item cria o rascunho, e o número entra no endereço', async () => {
    const server = fakeServer();
    const h = await start('/loja/pdv');
    const pos = screenOf(h) as PosScope;
    expect(pos.sale).toBeUndefined();
    expect(pos.shortcuts.map((shortcut) => shortcut.name)).toEqual(['Banho', 'Tosa higiênica']); // sem hospedagem

    await pos.onAddShortcut(1);
    await h.settle();
    expect(server.create).toHaveBeenCalledWith(1, undefined);
    expect(server.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'servico', refId: 1, quantity: 1, discount: 0, size: 'M' }] });
    expect(h.history.token).toBe('/loja/pdv?pva=99');
    expect(pos.lines).toHaveLength(1);

    // o mesmo serviço de novo soma 1; a linha editada manda a lista inteira
    await pos.onAddShortcut(1);
    await h.settle();
    expect(pos.lines[0]!.quantity).toBe(2);
    await pos.onEditLine('0', 3, 5);
    await h.settle();
    expect(server.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'servico', refId: 1, quantity: 3, discount: 500 }] });
    expect(pos.lines[0]!.subtotal).toBe(5000 * 3 - 500);
    // um segundo item não troca a linha que não mudou (a view não a redesenha)
    const first = pos.lines[0];
    await pos.onAddShortcut(2);
    await h.settle();
    expect(pos.lines).toHaveLength(2);
    expect(pos.lines[0]).toBe(first);
    await pos.onRemoveLine('1');
    await h.settle();
    // desconto maior que o item: o presenter recusa e avisa
    await pos.onEditLine('0', 1, 999);
    await h.settle();
    expect(pos.notice).toContain('passa do valor do item');
    expect(pos.lines[0]!.quantity).toBe(3);

    await pos.onRemoveLine('0');
    await h.settle();
    expect(pos.lines).toEqual([]);
    expect(server.create).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('a busca: a resposta da digitação mais nova vence; Enter põe o primeiro disponível', async () => {
    fakeServer();
    const search = mockAction(ProductQuery, (action) => ({
      page: {
        items: (action.queryParams['q'] === 'ra' ? [product(1, 'Ração velha', 1000)] : [product(7, 'Ração Adultos 15 kg', 12990, 0), product(8, 'Ração Filhotes', 8990)]) as ProductRow[],
        total: 2,
        page: 0,
        size: 25,
      },
    }));
    const h = await start('/loja/pdv');
    const pos = screenOf(h) as PosScope;
    const held = holdAction(ProductQuery);
    // a view espelha cada tecla e busca na pausa
    pos.onSyncSearch('ra');
    await pos.onSearch('ra');
    pos.onSyncSearch('racao');
    await pos.onSearch('racao');
    expect(pos.searching).toBe(true);
    held.calls[1]!.release();
    await h.settle();
    held.calls[0]!.release(); // a resposta velha chega por último e fica quieta
    await h.settle();
    held.restore();
    expect(pos.searching).toBe(false);
    expect(search).toHaveBeenCalledTimes(2);
    expect(pos.results.map((hit) => [hit.name, hit.available])).toEqual([
      ['Ração Adultos 15 kg', false],
      ['Ração Filhotes', true],
    ]);

    await pos.onAddFirst();
    await h.settle();
    expect(lastServer.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'produto', refId: 8, quantity: 1, discount: 0 }] });
    h.release();
  });

  it('Enter logo depois de digitar (leitor de código de barras) busca o texto novo antes de pôr o item', async () => {
    fakeServer();
    const search = mockAction(ProductQuery, (action) => ({
      page: {
        items: (action.queryParams['q'] === 'racao' ? [product(1, 'Ração velha', 1000)] : [product(8, 'Ração Filhotes', 8990, 10, '7898')]) as ProductRow[],
        total: 1,
        page: 0,
        size: 25,
      },
    }));
    const h = await start('/loja/pdv');
    const pos = screenOf(h) as PosScope;
    pos.onSyncSearch('racao');
    await pos.onSearch('racao');
    await h.settle();
    expect(pos.results.map((hit) => hit.name)).toEqual(['Ração velha']);

    // o leitor digita o código e tecla Enter antes da pausa que dispararia a busca
    pos.onSyncSearch('7898');
    await pos.onAddFirst();
    await h.settle();
    expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ queryParams: expect.objectContaining({ unidade: 1, q: '7898' }) }));
    expect(lastServer.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'produto', refId: 8, quantity: 1, discount: 0 }] });
    expect(pos.results.map((hit) => hit.name)).toEqual(['Ração Filhotes']);
    h.release();
  });

  it('o cliente: escolhido antes do primeiro item aparece no cabeçalho; limpar a combo tira da venda', async () => {
    const server = fakeServer();
    mockAction(CustomerQuery, () => ({ page: { items: [{ id: 10, name: 'Carla Souza', cpf: '', phones: [] } as never], total: 1, page: 0, size: 25 } }));
    const h = await start('/loja/pdv');
    const pos = screenOf(h) as PosScope;
    const picker = pos.customerPicker!;
    await picker.find('car');
    await picker.onPick(10);
    await h.settle();
    expect(pos.customerId).toBe(10);
    expect(pos.customerLabel).toBe('Cliente: Carla Souza');

    await pos.onAddShortcut(1);
    await h.settle();
    expect(server.create).toHaveBeenCalledWith(1, 10);

    // o "x" da combo
    await picker.onClear();
    await h.settle();
    expect(pos.customerId).toBeUndefined();
    expect(pos.customerLabel).toBe('Sem cliente identificado');
    expect(server.update).toHaveBeenLastCalledWith(99, { customerId: null });
    h.release();
  });

  it('F5 num carrinho com cliente: a combo mostra o cliente', async () => {
    fakeServer({ ...draft(15, [RACAO]), customerId: 10, customerName: 'Carla Souza' });
    const h = await start('/loja/pdv?pva=15');
    const pos = screenOf(h) as PosScope;
    expect(pos.customerPicker!.selectedId).toBe(10);
    expect(pos.customerPicker!.selectedLabel).toBe('Carla Souza');
    h.release();
  });

  it('descartar cancela o rascunho e limpa o endereço', async () => {
    fakeServer(draft(15, [RACAO]));
    const cancel = lastServer.cancel;
    const h = await start('/loja/pdv?pva=15');
    const pos = screenOf(h) as PosScope;
    await pos.onDiscard();
    await h.settle();
    expect(cancel).toHaveBeenCalledWith(15);
    expect(h.history.token).toBe('/loja/pdv');
    expect(pos.lines).toEqual([]);
    h.release();
  });

  it('um link antigo, de venda já paga, não reabre o carrinho', async () => {
    fakeServer(draft(15, [RACAO], 'paga'));
    const h = await start('/loja/pdv?pva=15');
    const pos = screenOf(h) as PosScope;
    expect(h.history.token).toBe('/loja/pdv');
    expect(pos.notice).toContain('já está paga');
    expect(pos.lines).toEqual([]);
    h.release();
  });
});

describe('PDV: vender', () => {
  it('carrinho → pagamento (Pix) → autorização → recibo → nova venda', async () => {
    const server = fakeServer(draft(15, [RACAO]));
    const { pay, task: wait } = server;
    server.receipt.mockResolvedValue('<html><body>Recibo nº 15</body></html>');
    const h = await start('/loja/pdv?pva=15');
    const pos = screenOf(h) as PosScope;

    await pos.onCheckout();
    await h.settle();
    expect(h.history.token).toBe('/loja/pdv/pagamento?pva=15');
    const payment = h.scope.dialog as PosPaymentScope;
    expect(payment).toBeInstanceOf(PosPaymentScope);
    expect(payment.total).toBe(25980);
    expect(payment.canConfirm).toBe(false); // sem forma
    expect(screenOf(h)).toBe(pos);

    await payment.onSelectMethod(1); // Pix
    await h.settle();
    expect(h.history.token).toBe('/loja/pdv/pagamento?pva=15&pga=pix');
    expect(payment.canConfirm).toBe(true);

    await payment.onConfirm();
    await h.settle();
    expect(pay).toHaveBeenCalledWith(15, [{ method: 'pix', amount: 25980, installments: 1 }]);
    expect(wait).toHaveBeenCalledWith(7);
    expect(h.history.token).toBe('/loja/pdv/recibo?pza=15');
    const receipt = h.scope.dialog as PosReceiptScope;
    expect(receipt).toBeInstanceOf(PosReceiptScope);
    expect(receipt.html).toContain('Recibo nº 15');
    expect(pos.sale).toBeUndefined();
    expect(pos.lines).toEqual([]);

    await receipt.onClose();
    await h.settle();
    expect(h.history.token).toBe('/loja/pdv');
    expect(h.scope.dialog).toBeUndefined();
    // o carrinho não foi buscado de novo ao abrir e fechar os diálogos (regra 17)
    expect(server.get).toHaveBeenCalledTimes(2); // o PDV e o pagamento, uma vez cada
    h.release();
  });

  it('F5 no meio da autorização: a venda já paga leva ao recibo', async () => {
    fakeServer(draft(15, [RACAO], 'paga'));
    lastServer.receipt.mockResolvedValue('<p>Recibo</p>');
    const h = await start('/loja/pdv/pagamento?pva=15&pga=credito');
    expect(h.history.token).toBe('/loja/pdv/recibo?pza=15');
    expect(h.scope.dialog).toBeInstanceOf(PosReceiptScope);
    // o PDV atrás do recibo: carrinho vazio, sem o aviso de "venda já paga" sobre a venda que acabou de sair
    const pos = screenOf(h) as PosScope;
    expect(pos.sale).toBeUndefined();
    expect(pos.notice).toBe('');
    h.release();
  });

  it('cartão recusado: o aviso fica no diálogo, e o carrinho continua', async () => {
    fakeServer(draft(15, [{ ...RACAO, quantity: 1, price: 10013, subtotal: 10013 }]));
    lastServer.pay.mockResolvedValue({ taskId: 8 });
    lastServer.task.mockResolvedValue({ id: 8, kind: 'pagamento', progress: 1, done: true, error: 'Cartão recusado pela operadora.' });
    const h = await start('/loja/pdv/pagamento?pva=15&pga=credito');
    const payment = h.scope.dialog as PosPaymentScope;
    expect(payment.installmentOptions[0]).toBe('À vista · R$ 100,13');
    await payment.onSelectInstallments(2);
    await payment.onConfirm();
    await h.settle();
    expect(lastServer.pay).toHaveBeenCalledWith(15, [{ method: 'credito', amount: 10013, installments: 3 }]);
    expect(payment.error).toBe('Cartão recusado pela operadora.');
    expect(payment.authorizing).toBe(false);
    expect(h.history.token).toBe('/loja/pdv/pagamento?pva=15&pga=credito');
    expect((screenOf(h) as PosScope).lines).toHaveLength(1);
    h.release();
  });

  it('dinheiro: troco calculado; sem caixa aberto, o servidor recusa e o aviso aparece', async () => {
    fakeServer(draft(15, [RACAO]));
    lastServer.pay.mockRejectedValue(
      new ApiError(409, { code: 'conflito', message: 'Não há caixa aberto hoje nesta unidade.' }),
    );
    const h = await start('/loja/pdv/pagamento?pva=15&pga=dinheiro');
    const payment = h.scope.dialog as PosPaymentScope;
    payment.onSyncReceived('200.00');
    expect(payment.blocker).toBe('O valor recebido é menor que o total.');
    payment.onSyncReceived('300.00');
    expect(payment.changeLabel).toBe('Troco: R$ 40,20');
    await payment.onConfirm();
    await h.settle();
    expect(payment.error).toBe('Não há caixa aberto hoje nesta unidade.');
    expect(h.history.token).toBe('/loja/pdv/pagamento?pva=15&pga=dinheiro');
    h.release();
  });

  it('pagamento sem venda no endereço avisa; fechar volta ao PDV', async () => {
    fakeServer();
    const h = await start('/loja/pdv/pagamento');
    const payment = h.scope.dialog as PosPaymentScope;
    expect(payment.error).toContain('Não há venda em aberto');
    await payment.onClose();
    await h.settle();
    expect(h.history.token).toBe('/loja/pdv');
    h.release();
  });
});
