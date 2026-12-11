/*
 * Vendas: detalhe em diálogo (cancelar avisa a lista, fechar não).
 */
import { SaleGet, SaleReceiptGet, SaleUpdate } from 'petshop-shared-api';
import { SaleDetailScope, SalesScope, type SaleDetail } from 'petshop-frontend-presentation/sales';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { mockAction, screenOf } from './harness';
import { summary, mockList, start } from './sales.fixture';

afterEach(() => vi.restoreAllMocks());
describe('vendas: o detalhe', () => {
  const DETAIL: SaleDetail = {
    ...summary(1),
    items: [
      { kind: 'product', refId: 7, quantity: 1, price: 10000, discount: 0, name: 'Ração', subtotal: 10000 },
      { kind: 'service', refId: 1, quantity: 1, price: 2845, discount: 500, name: 'Banho', subtotal: 2345 },
    ],
  };

  it('abrir e fechar não refaz a lista; cancelar (gerente) avisa a lista', async () => {
    const list = mockList();
    mockAction(SaleGet, () => ({ sale: DETAIL }));
    const cancel = mockAction(SaleUpdate, () => ({ sale: { ...DETAIL, status: 'cancelled' as const } }));
    const h = await start('/loja/vendas?vda=30d');
    const sales = screenOf(h) as SalesScope;

    await sales.onOpenSale(1);
    await h.settle();
    expect(h.history.token).toBe('/loja/vendas/detalhe?vda=30d&vta=1');
    const detail = h.scope.dialog as SaleDetailScope;
    expect(detail.title).toBe('Venda nº 1');
    expect(detail.items.map((item) => [item.name, item.discountLabel, item.subtotalLabel])).toEqual([
      ['Ração', '', 'R$ 100,00'],
      ['Banho', '− R$ 5,00', 'R$ 23,45'],
    ]);
    expect(detail.payments).toEqual(['Pix · R$ 123,45']);
    expect(detail.canCancel).toBe(true);
    expect(screenOf(h)).toBe(sales);
    expect(list).toHaveBeenCalledTimes(1);

    await detail.onCancelSale();
    await h.settle();
    expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: { status: 'cancelled' } }));
    expect(detail.statusLabel).toBe('Cancelada');
    expect(detail.canCancel).toBe(false);
    expect(list).toHaveBeenCalledTimes(2);

    await detail.onClose();
    await h.settle();
    expect(h.history.token).toBe('/loja/vendas?vda=30d');
    expect(list).toHaveBeenCalledTimes(2);
    h.release();
  });

  it('o caixa não cancela venda paga', async () => {
    mockList();
    mockAction(SaleGet, () => ({ sale: DETAIL }));
    const h = await start('/loja/vendas/detalhe?vta=1', 'cashier');
    expect((h.scope.dialog as SaleDetailScope).canCancel).toBe(false);
    h.release();
  });

  it('o recibo aparece no diálogo e some ao voltar aos itens', async () => {
    mockList();
    mockAction(SaleGet, () => ({ sale: DETAIL }));
    mockAction(SaleReceiptGet, () => ({ receipt: { content: new Blob(['<html>recibo</html>']), contentType: 'text/html' } }));
    const h = await start('/loja/vendas/detalhe?vta=1');
    const detail = h.scope.dialog as SaleDetailScope;
    await detail.onShowReceipt();
    await h.settle();
    expect(detail.receiptHtml).toBe('<html>recibo</html>');
    await detail.onHideReceipt();
    await h.settle();
    expect(detail.receiptHtml).toBeUndefined();
    h.release();
  });
});
