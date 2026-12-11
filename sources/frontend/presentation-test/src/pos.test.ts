/*
 * PDV: o carrinho em rascunho no servidor (o endereço leva só o número), a busca, o pagamento com
 * autorização lenta e o recibo.
 */
import { CustomerQuery } from 'petshop-shared-api';
import { PosScope } from 'petshop-frontend-presentation/pos';
import { ProductQuery, type ProductRow } from 'petshop-shared-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { holdAction, mockAction, screenOf } from './harness';
import { product, draft, DOG_FOOD, lastServer, fakeServer, start } from './pos.fixture';

afterEach(() => vi.restoreAllMocks());
describe('PDV: o carrinho', () => {
  it('um link com a venda em rascunho reabre o carrinho (F5)', async () => {
    const server = fakeServer(draft(15, [DOG_FOOD]));
    const h = await start('/store/pos?pva=15');
    const pos = screenOf(h) as PosScope;
    expect(pos).toBeInstanceOf(PosScope);
    expect(h.history.token).toBe('/store/pos?pva=15');
    expect(pos.lines.map((line) => [line.name, line.quantity, line.subtotalLabel])).toEqual([['Ração Adultos 15 kg', 2, 'R$ 259,80']]);
    expect(pos.totalLabel).toBe('R$ 259,80');
    expect(pos.canCheckout).toBe(true);
    expect(server.get).toHaveBeenCalledTimes(1);
    h.release();
  });

  it('o primeiro item cria o rascunho, e o número entra no endereço', async () => {
    const server = fakeServer();
    const h = await start('/store/pos');
    const pos = screenOf(h) as PosScope;
    expect(pos.sale).toBeUndefined();
    expect(pos.shortcuts.map((shortcut) => shortcut.name)).toEqual(['Banho', 'Tosa higiênica']); // sem hospedagem

    await pos.onAddShortcut(1);
    await h.settle();
    expect(server.create).toHaveBeenCalledWith(1, undefined);
    expect(server.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'service', refId: 1, quantity: 1, discount: 0, size: 'M' }] });
    expect(h.history.token).toBe('/store/pos?pva=99');
    expect(pos.lines).toHaveLength(1);

    // o mesmo serviço de novo soma 1; a linha editada manda a lista inteira
    await pos.onAddShortcut(1);
    await h.settle();
    expect(pos.lines[0]!.quantity).toBe(2);
    await pos.onEditLine('0', 3, 5);
    await h.settle();
    expect(server.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'service', refId: 1, quantity: 3, discount: 500 }] });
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
        items: (action.queryParams['q'] === 'ra'
          ? [product(1, 'Ração velha', 1000)]
          : [product(7, 'Ração Adultos 15 kg', 12990, 0), product(8, 'Ração Filhotes', 8990)]) as ProductRow[],
        total: 2,
        page: 0,
        size: 25,
      },
    }));
    const h = await start('/store/pos');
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
    expect(lastServer.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'product', refId: 8, quantity: 1, discount: 0 }] });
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
    const h = await start('/store/pos');
    const pos = screenOf(h) as PosScope;
    pos.onSyncSearch('racao');
    await pos.onSearch('racao');
    await h.settle();
    expect(pos.results.map((hit) => hit.name)).toEqual(['Ração velha']);

    // o leitor digita o código e tecla Enter antes da pausa que dispararia a busca
    pos.onSyncSearch('7898');
    await pos.onAddFirst();
    await h.settle();
    expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ queryParams: expect.objectContaining({ unit: 1, q: '7898' }) }));
    expect(lastServer.update).toHaveBeenLastCalledWith(99, { items: [{ kind: 'product', refId: 8, quantity: 1, discount: 0 }] });
    expect(pos.results.map((hit) => hit.name)).toEqual(['Ração Filhotes']);
    h.release();
  });

  it('o cliente: escolhido antes do primeiro item aparece no cabeçalho; limpar a combo tira da venda', async () => {
    const server = fakeServer();
    mockAction(CustomerQuery, () => ({ page: { items: [{ id: 10, name: 'Carla Souza', cpf: '', phones: [] } as never], total: 1, page: 0, size: 25 } }));
    const h = await start('/store/pos');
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
    fakeServer({ ...draft(15, [DOG_FOOD]), customerId: 10, customerName: 'Carla Souza' });
    const h = await start('/store/pos?pva=15');
    const pos = screenOf(h) as PosScope;
    expect(pos.customerPicker!.selectedId).toBe(10);
    expect(pos.customerPicker!.selectedLabel).toBe('Carla Souza');
    h.release();
  });

  it('descartar cancela o rascunho e limpa o endereço', async () => {
    fakeServer(draft(15, [DOG_FOOD]));
    const cancel = lastServer.cancel;
    const h = await start('/store/pos?pva=15');
    const pos = screenOf(h) as PosScope;
    await pos.onDiscard();
    await h.settle();
    expect(cancel).toHaveBeenCalledWith(15);
    expect(h.history.token).toBe('/store/pos');
    expect(pos.lines).toEqual([]);
    h.release();
  });

  it('um link antigo, de venda já paga, não reabre o carrinho', async () => {
    fakeServer(draft(15, [DOG_FOOD], 'paid'));
    const h = await start('/store/pos?pva=15');
    const pos = screenOf(h) as PosScope;
    expect(h.history.token).toBe('/store/pos');
    expect(pos.notice).toContain('já está paga');
    expect(pos.lines).toEqual([]);
    h.release();
  });
});
