/*
 * Stock (batch C): grouping and alerts in the address, movement (with the product picker) and
 * inventory count; the dialogs notify the screen after changing the stock, and opening and closing does not reload.
 */
import { ProductPickerScope } from 'petshop-frontend-presentation/components';
import { CategoryQuery } from 'petshop-shared-api';
import { StockCountScope, StockMovementScope, StockScope } from 'petshop-frontend-presentation/stock';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockProducts, mockStock, queried } from './catalog.fixture';
import { mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

/** Text with the currency's (Intl) fixed space as a regular space. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

const start = (location: string) => startPetshop(location, { session: sessionOf('manager') });
const screen = (h: Harness) => screenOf(h) as StockScope;

describe('stock', () => {
  it('cold start grouped and alerts only; the totals are for the whole unit', async () => {
    const api = mockStock();
    const h = await start('/store/stock?esa=supplier&esb=1');
    const scope = screen(h);
    expect(scope).toBeInstanceOf(StockScope);
    expect(api.levels).toHaveBeenCalledWith(queried({ unit: 1 }));
    expect(scope.grouping).toEqual(['supplierName']);
    expect(scope.rows.map((r) => r.productId)).toEqual([2, 3]);
    expect(scope.productCount).toBe(3);
    expect(scope.alertCount).toBe(2);
    expect(plain(scope.totalValueLabel)).toBe('R$ 130,00');
    await scope.onAlertsOnly(false);
    await scope.onGroupBy(undefined);
    await h.settle();
    expect(h.history.token).toBe('/store/stock');
    expect(scope.rows).toHaveLength(3);
    h.release();
  });

  it('an unknown grouping leaves the address', async () => {
    mockStock();
    const h = await start('/store/stock?esa=marca');
    expect(h.history.token).toBe('/store/stock');
    h.release();
  });

  it('movement: opens with the product, posts and notifies the screen; closing does not reload', async () => {
    const stock = mockStock();
    mockProducts();
    const h = await start('/store/stock');
    await screen(h).onMove(1, 'adjustment');
    await h.settle();
    expect(h.history.token).toBe('/store/stock/movement?ema=1&emb=adjustment');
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

    await screen(h).onMove(1, 'in');
    await h.settle();
    const again = h.scope.dialog as StockMovementScope;
    again.onSyncQuantity('5');
    await again.onSave();
    await h.settle();
    expect(stock.move).toHaveBeenCalledWith(expect.objectContaining({ fields: { unitId: 1, productId: 1, kind: 'in', quantity: 5 } }));
    expect(h.history.token).toBe('/store/stock');
    expect(stock.levels).toHaveBeenCalledTimes(2);
    h.release();
  });

  it('movement: the chosen kind goes to the address (F5 keeps it)', async () => {
    mockStock();
    mockProducts();
    const h = await start('/store/stock/movement?ema=1');
    const dialog = h.scope.dialog as StockMovementScope;
    await dialog.onPickKind(dialog.kinds.indexOf('out'));
    await h.settle();
    expect(dialog.kind).toBe('out');
    expect(h.history.token).toBe('/store/stock/movement?ema=1&emb=out');
    await dialog.onPickKind(0);
    await h.settle();
    expect(h.history.token).toBe('/store/stock/movement?ema=1');
    h.release();
  });

  it('movement without a product: picks through the picker, which searches the server', async () => {
    mockStock();
    const products = mockProducts();
    const h = await start('/store/stock/movement');
    const dialog = h.scope.dialog as StockMovementScope;
    expect(dialog.product).toBeUndefined();
    const picker = dialog.picker as ProductPickerScope;
    await picker.onSearch('product');
    expect(products.list).toHaveBeenLastCalledWith(queried({ q: 'product', page: 0, size: 25, unit: 1 }));
    expect(plain(picker.options[0]!.label)).toBe('PC-00001 · Produto 1 · R$ 10,00 · 10 un.');
    await picker.onPick(1);
    await h.settle();
    expect(h.history.token).toBe('/store/stock/movement?ema=1');
    expect(dialog.productName).toBe('Produto 1');
    expect(plain(picker.selectedLabel)).toBe('PC-00001 · Produto 1 · R$ 10,00 · 10 un.');
    h.release();
  });

  it('inventory count: category in the address, count in the grid and adjustment of the discrepancies', async () => {
    const stock = mockStock();
    mockAction(CategoryQuery, () => ({
      categories: [{ id: 2, parentId: null, name: 'Rações', attributes: [], relations: [], productCount: 3 }],
    }));
    const h = await start('/store/stock/count?eia=2');
    const dialog = h.scope.dialog as StockCountScope;
    expect(dialog.categories.map((c) => c.label)).toEqual(['Rações (3)']);
    expect(stock.levels).toHaveBeenCalledWith(queried({ unit: 1, category: 2 }));
    expect(dialog.summary).toBe('0 de 3 contados · 0 divergências');
    await dialog.onCount(2, 5);
    await dialog.onFillExpected();
    await h.settle();
    expect(dialog.summary).toBe('3 de 3 contados · 1 divergência · saldo +2 un.');
    await dialog.onApply();
    await h.settle();
    expect(stock.count).toHaveBeenCalledWith(expect.objectContaining({ fields: { unitId: 1, counts: [{ productId: 2, quantity: 5 }] } }));
    expect(dialog.notice).toBe('1 produto ajustado.');
    expect(screen(h)).toBeInstanceOf(StockScope);
    h.release();
  });
});
