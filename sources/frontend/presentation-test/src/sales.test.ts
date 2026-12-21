/*
 * Sales: server list with filters, order and page in the address; CSV export built by the
 * presentation and tested without a browser.
 */
import { SaleExport, SaleQuery } from 'petshop-shared-api';
import { FileSaver } from 'petshop-frontend-presentation/infra';
import { salesCsv, SalesScope } from 'petshop-frontend-presentation/sales';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { holdAction, mockAction, screenOf } from './harness';
import { summary, pageOf, mockList, start } from './sales.fixture';
import { queried } from './catalog.fixture';

afterEach(() => vi.restoreAllMocks());
describe('sales: the list', () => {
  it('cold: filters, page and order from the address go to the API; the address comes back the same', async () => {
    const list = mockList(() => pageOf([summary(1)], 1, 40));
    const h = await start('/store/sales?vda=month&vdb=2&vdc=pix&vdd=2&vde=total:desc');
    const sales = screenOf(h) as SalesScope;
    expect(sales).toBeInstanceOf(SalesScope);
    expect(h.history.token).toBe('/store/sales?vda=month&vdb=2&vdc=pix&vdd=2&vde=total:desc');
    expect(list).toHaveBeenCalledWith({ unitId: 1, period: 'month', sellerId: 2, method: 'pix', page: 1, size: 25, sort: [{ field: 'total', desc: true }] });
    expect(sales.rows[0]).toMatchObject({ id: 1, atLabel: '03/12/2026 14:05', methodsLabel: 'Pix', statusLabel: 'Paga' });
    expect(sales.summaryLabel).toBe('40 vendas · R$ 123,45 recebidos');
    // sellers: only those who sell, from the unit
    expect(sales.sellerOptions).toEqual(['Todos os vendedores', 'Bruno Lima']);
    expect(sales.sellerIndex).toBe(1);
    expect(sales.methodIndex).toBe(2);
    h.release();
  });

  it('the address is outside input: unknown period and order go away', async () => {
    const list = mockList();
    const h = await start('/store/sales?vda=bogus&vde=bogus:asc,total:up&vdc=bogus');
    expect(h.history.token).toBe('/store/sales');
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ period: '7d', sort: [], method: undefined, page: 0 }));
    h.release();
  });

  it('the page beyond the last: the API returns the last one and the address follows', async () => {
    mockList((query) => pageOf([summary(1)], Math.min(query.page, 2), 60));
    const h = await start('/store/sales?vdd=9');
    expect(h.history.token).toBe('/store/sales?vdd=3');
    expect((screenOf(h) as SalesScope).page).toBe(3);
    h.release();
  });

  it('filter and order change the address (same place); the default order stays out of it', async () => {
    const list = mockList((query) => pageOf([summary(1)], query.page, 100));
    const h = await start('/store/sales?vdd=3');
    const sales = screenOf(h) as SalesScope;

    await sales.onSelectMethod(4); // credit
    await h.settle();
    expect(h.history.token).toBe('/store/sales?vdc=credit');

    await sales.onGridRequest({ sort: [{ field: 'customerName', desc: false }], page: 1 });
    await h.settle();
    expect(h.history.token).toBe('/store/sales?vdc=credit&vde=customerName:asc');

    await sales.onSelectPage(2);
    await h.settle();
    expect(h.history.token).toBe('/store/sales?vdc=credit&vdd=2&vde=customerName:asc');

    // a column that does not sort is discarded; the default order is again out of the address
    await sales.onGridRequest({
      sort: [
        { field: 'methodsLabel', desc: false },
        { field: 'at', desc: true },
      ],
      page: 2,
    });
    await h.settle();
    expect(h.history.token).toBe('/store/sales?vdc=credit');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ sort: [], page: 0, method: 'credit' }));

    await sales.periodPicker!.onPick('today');
    await h.settle();
    expect(h.history.token).toBe('/store/sales?vda=today&vdc=credit');
    h.release();
  });

  it('back and forward redo the list of each address', async () => {
    const list = mockList();
    const h = await start('/store/sales');
    h.history.navigate('/store/sales?vda=30d');
    await h.settle();
    expect((screenOf(h) as SalesScope).period).toBe('30d');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ period: '30d' }));
    h.history.navigate('/store/sales');
    await h.settle();
    expect((screenOf(h) as SalesScope).period).toBe('7d');
    expect(list).toHaveBeenCalledTimes(3);
    h.release();
  });
});

describe('sales: the seller filter', () => {
  it('a seller from the address who does not sell in the unit: the filter goes, and the list and address follow', async () => {
    const list = mockList();
    const h = await start('/store/sales?vda=30d&vdb=5&vdd=2'); // 5 is a veterinarian
    const sales = screenOf(h) as SalesScope;
    expect(sales.seller).toBeUndefined();
    expect(sales.sellerIndex).toBe(0);
    expect(h.history.token).toBe('/store/sales?vda=30d');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ period: '30d', sellerId: undefined, page: 0 }));
    h.release();
  });

  it("the shell switches the unit: the old unit's seller leaves the filter", async () => {
    const list = mockList();
    const h = await start('/store/sales?vdb=2');
    await (h.scope.body as RestrictedScope).onSelectUnit(2);
    await h.settle();
    const sales = screenOf(h) as SalesScope;
    expect(sales.sellerOptions).toEqual(['Todos os vendedores', 'Edu Reis']);
    expect(sales.seller).toBeUndefined();
    expect(h.history.token).toBe('/store/sales?lja=2');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ unitId: 2, sellerId: undefined }));
    h.release();
  });
});

describe('sales: Back in the middle of the load', () => {
  it("the response of the abandoned load does not cover the address's list", async () => {
    mockList((query) => pageOf([summary(query.period === '30d' ? 30 : 7)]));
    const h = await start('/store/sales');
    const sales = screenOf(h) as SalesScope;
    const held = holdAction(SaleQuery);
    h.history.navigate('/store/sales?vda=30d');
    await h.settle();
    expect(sales.loading).toBe(true);
    h.history.navigate('/store/sales'); // the 7-day list is at hand: nothing to fetch
    await h.settle();
    held.releaseAll();
    await h.settle();
    held.restore();
    expect(sales.period).toBe('7d');
    expect(sales.loading).toBe(false);
    expect(sales.rows.map((row) => row.id)).toEqual([7]);
    h.release();
  });
});
describe('sales: the page loads without holding the screen', () => {
  it('a filter chosen while the page loads answers at once, and the last query asked for wins', async () => {
    mockList((query) => pageOf([summary(query.method === 'credit' ? 4 : query.method === 'pix' ? 2 : 1)]));
    const h = await start('/store/sales');
    const sales = screenOf(h) as SalesScope;
    const held = holdAction(SaleQuery);
    try {
      // credit: the action ends without waiting for its page (it would hold the next click until the answer)
      await sales.onSelectMethod(4);
      await h.settle();
      expect(sales.loading).toBe(true);
      expect(h.history.token).toBe('/store/sales?vdc=credit');
      // pix, while the credit page is still on its way
      await sales.onSelectMethod(2);
      await h.settle();
      expect(h.history.token).toBe('/store/sales?vdc=pix');
      expect(held.calls.map((call) => call.action.method)).toEqual(['credit', 'pix']);

      held.calls[1]!.release();
      await h.settle();
      expect(sales.loading).toBe(false);
      expect(sales.rows.map((row) => row.id)).toEqual([2]);
      // the older answer arrives last and writes nothing: a newer deliver under the key dropped it
      held.calls[0]!.release();
      await h.settle();
      expect(sales.rows.map((row) => row.id)).toEqual([2]);
      expect(sales.method).toBe('pix');
    } finally {
      held.restore();
    }
    h.release();
  });
});

describe('sales: CSV export', () => {
  it('the content: header, raw values in reais, fields with semicolons in quotes, BOM', () => {
    const csv = salesCsv([
      summary(7, {
        total: 123450,
        customerName: 'Silva; Filhos "Ltda"',
        payments: [{ method: 'credit', amount: 123450, installments: 3 }],
        methods: ['credit'],
      }),
      summary(8, { total: 5, customerName: '', status: 'cancelled' }),
    ]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Número;Data;Unidade;Vendedor;Cliente;Itens;Formas;Situação;Total (R$)',
      '7;2026-12-03 14:05;São Paulo;Bruno Lima;"Silva; Filhos ""Ltda""";2;Crédito 3x;Paga;1234,50',
      '8;2026-12-03 14:05;São Paulo;Bruno Lima;;2;Pix;Cancelada;0,05',
      '',
    ]);
  });

  it('the action fetches all rows of the query and hands the file to the save service', async () => {
    mockList();
    const rows = mockAction(SaleExport, () => ({ rows: { items: [summary(1), summary(2)], total: 2, sum: 24690 } }));
    const saved: { name: string; content: Blob }[] = [];
    FileSaver.INSTANCE.install((name, content) => saved.push({ name, content }));
    const h = await start('/store/sales?vda=today&vdc=pix&vde=total:asc&vdd=2');
    const sales = screenOf(h) as SalesScope;
    await sales.onExportCsv();
    await h.settle();
    expect(rows).toHaveBeenCalledWith(queried({ period: 'today', method: 'pix', sort: 'total:asc' }));
    expect(saved).toHaveLength(1);
    expect(saved[0]!.name).toBe('vendas-today.csv');
    expect(saved[0]!.content.type).toBe('text/csv;charset=utf-8');
    const text = await saved[0]!.content.text();
    expect(text.split('\r\n')).toHaveLength(4);
    expect(sales.exportNote).toBe('2 vendas exportadas.');
    expect(sales.exporting).toBe(false);
    h.release();
  });
});
