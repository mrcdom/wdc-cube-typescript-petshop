/*
 * Estoque (lote C): agrupamento e alertas no endereço, movimento (com o seletor de produto) e
 * inventário; os diálogos avisam a tela depois de mudar o estoque, e abrir e fechar não recarrega.
 */
import { ProductPickerScope } from 'petshop-frontend-presentation/components';
import { CategoryQuery } from 'petshop-shared-api';
import { StockCountScope, StockMovementScope, StockScope } from 'petshop-frontend-presentation/stock';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts, mockStock, queried } from './catalog.fixture';
import { mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Texto com o espaço fixo da moeda (Intl) como espaço comum. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

const start = (location: string) => startPetshop(location, { session: sessionOf('gerente') });
const screen = (h: Harness) => screenOf(h) as StockScope;

describe('estoque', () => {
  it('partida a frio agrupada e só alertas; os totais são da unidade toda', async () => {
    const api = mockStock();
    const h = await start('/loja/estoque?esa=fornecedor&esb=1');
    const scope = screen(h);
    expect(scope).toBeInstanceOf(StockScope);
    expect(api.levels).toHaveBeenCalledWith(queried({ unidade: 1 }));
    expect(scope.grouping).toEqual(['supplierName']);
    expect(scope.rows.map((r) => r.productId)).toEqual([2, 3]);
    expect(scope.productCount).toBe(3);
    expect(scope.alertCount).toBe(2);
    expect(plain(scope.totalValueLabel)).toBe('R$ 130,00');
    await scope.onAlertsOnly(false);
    await scope.onGroupBy(undefined);
    await h.settle();
    expect(h.history.token).toBe('/loja/estoque');
    expect(scope.rows).toHaveLength(3);
    h.release();
  });

  it('agrupamento desconhecido sai do endereço', async () => {
    mockStock();
    const h = await start('/loja/estoque?esa=marca');
    expect(h.history.token).toBe('/loja/estoque');
    h.release();
  });

  it('movimento: abre com o produto, lança e avisa a tela; fechar não recarrega', async () => {
    const stock = mockStock();
    mockProducts();
    const h = await start('/loja/estoque');
    await screen(h).onMove(1, 'ajuste');
    await h.settle();
    expect(h.history.token).toBe('/loja/estoque/movimento?ema=1&emb=ajuste');
    const dialog = h.scope.dialog as StockMovementScope;
    expect(dialog.productName).toBe('Produto 1');
    expect(dialog.current).toBe(10);
    dialog.onSyncQuantity('-12');
    expect(dialog.quantityError).toBe('Não há estoque para isso (há 10).');
    dialog.onSyncQuantity('-3');
    expect(dialog.resultLabel).toBe('10 → 7');
    await dialog.onClose();
    await h.settle();
    expect(stock.levels).toHaveBeenCalledTimes(1);

    await screen(h).onMove(1, 'entrada');
    await h.settle();
    const again = h.scope.dialog as StockMovementScope;
    again.onSyncQuantity('5');
    await again.onSave();
    await h.settle();
    expect(stock.move).toHaveBeenCalledWith(expect.objectContaining({ body: { unitId: 1, productId: 1, kind: 'entrada', quantity: 5 } }));
    expect(h.history.token).toBe('/loja/estoque');
    expect(stock.levels).toHaveBeenCalledTimes(2);
    h.release();
  });

  it('movimento: o tipo escolhido vai ao endereço (F5 o mantém)', async () => {
    mockStock();
    mockProducts();
    const h = await start('/loja/estoque/movimento?ema=1');
    const dialog = h.scope.dialog as StockMovementScope;
    await dialog.onPickKind(dialog.kinds.indexOf('saida'));
    await h.settle();
    expect(dialog.kind).toBe('saida');
    expect(h.history.token).toBe('/loja/estoque/movimento?ema=1&emb=saida');
    await dialog.onPickKind(0);
    await h.settle();
    expect(h.history.token).toBe('/loja/estoque/movimento?ema=1');
    h.release();
  });

  it('movimento sem produto: escolhe pelo seletor, que busca no servidor', async () => {
    mockStock();
    const products = mockProducts();
    const h = await start('/loja/estoque/movimento');
    const dialog = h.scope.dialog as StockMovementScope;
    expect(dialog.product).toBeUndefined();
    const picker = dialog.picker as ProductPickerScope;
    await picker.onSearch('produto');
    expect(products.list).toHaveBeenLastCalledWith(queried({ q: 'produto', page: 0, size: 25, unidade: 1 }));
    expect(plain(picker.options[0]!.label)).toBe('PC-00001 · Produto 1 · R$ 10,00 · 10 un.');
    await picker.onPick(1);
    await h.settle();
    expect(h.history.token).toBe('/loja/estoque/movimento?ema=1');
    expect(dialog.productName).toBe('Produto 1');
    expect(plain(picker.selectedLabel)).toBe('PC-00001 · Produto 1 · R$ 10,00 · 10 un.');
    h.release();
  });

  it('inventário: categoria no endereço, contagem na grade e ajuste das divergências', async () => {
    const stock = mockStock();
    mockAction(CategoryQuery, () => ({
      categories: [{ id: 2, parentId: null, name: 'Rações', attributes: [], relations: [], productCount: 3 }],
    }));
    const h = await start('/loja/estoque/inventario?eia=2');
    const dialog = h.scope.dialog as StockCountScope;
    expect(dialog.categories.map((c) => c.label)).toEqual(['Rações (3)']);
    expect(stock.levels).toHaveBeenCalledWith(queried({ unidade: 1, categoria: 2 }));
    expect(dialog.summary).toBe('0 de 3 contados · 0 divergências');
    await dialog.onCount(2, 5);
    await dialog.onFillExpected();
    await h.settle();
    expect(dialog.summary).toBe('3 de 3 contados · 1 divergência · saldo +2 un.');
    await dialog.onApply();
    await h.settle();
    expect(stock.count).toHaveBeenCalledWith(expect.objectContaining({ body: { unitId: 1, counts: [{ productId: 2, quantity: 5 }] } }));
    expect(dialog.notice).toBe('1 produto ajustado.');
    expect(screen(h)).toBeInstanceOf(StockScope);
    h.release();
  });
});
