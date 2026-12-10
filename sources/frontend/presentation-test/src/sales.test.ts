/*
 * Vendas: lista do servidor com filtros, ordem e página no endereço; detalhe em diálogo (cancelar
 * avisa a lista, fechar não); exportação CSV montada pela apresentação e testada sem navegador.
 */
import { SaleExport, SaleGet, SaleQuery, SaleReceiptGet, SaleUpdate, UserQuery, type SortTerm } from 'petshop-shared-api';
import { FileSaver } from 'petshop-frontend-presentation/infra';
import {
  SaleDetailScope,
  salesCsv,
  SalesScope,
  type SaleDetail,
  type SaleSummary,
  type SalesPage,
} from 'petshop-frontend-presentation/sales';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RestrictedScope } from 'petshop-frontend-presentation/restricted';
import { holdAction, mockAction, screenOf, sessionOf, startPetshop, type Harness } from './harness';

afterEach(() => vi.restoreAllMocks());

function summary(id: number, extra: Partial<SaleSummary> = {}): SaleSummary {
  return {
    id,
    unitId: 1,
    cashId: 3,
    sellerId: 2,
    customerId: 10,
    status: 'paga',
    payments: [{ method: 'pix', amount: 12345, installments: 1 }],
    total: 12345,
    at: '2026-12-03T14:05',
    sellerName: 'Bruno Lima',
    customerName: 'Carla Souza',
    unitName: 'São Paulo',
    itemCount: 2,
    methods: ['pix'],
    ...extra,
  };
}

function pageOf(items: SaleSummary[], page = 0, total = items.length): SalesPage {
  return { items, total, page, size: 25, sum: items.reduce((sum, sale) => sum + sale.total, 0) };
}

/** A consulta que a lista mandou, lida dos parâmetros da ação (como as asserções a comparam). */
interface ListQuery {
  unitId: number;
  period: string;
  sellerId?: number | undefined;
  method?: string | undefined;
  page: number;
  size: number;
  sort: SortTerm[];
}

function queryOf(action: SaleQuery | SaleExport): ListQuery {
  const q = action.queryParams;
  const sort = typeof q['sort'] === 'string' ? q['sort'].split(',').map((term) => ({ field: term.split(':')[0]!, desc: term.endsWith(':desc') })) : [];
  return {
    unitId: q['unidade'] as number,
    period: q['periodo'] as string,
    sellerId: q['vendedor'] as number | undefined,
    method: q['forma'] as string | undefined,
    page: q['page'] as number,
    size: q['size'] as number,
    sort,
  };
}

function mockList(answer: (query: ListQuery) => SalesPage = () => pageOf([summary(1), summary(2)])) {
  mockAction(UserQuery, () => ({
    users: [
      { id: 2, name: 'Bruno Lima', profile: 'caixa', unitIds: [1] },
      { id: 5, name: 'Dora Alves', profile: 'veterinario', unitIds: [1] },
      { id: 6, name: 'Edu Reis', profile: 'recepcao', unitIds: [2] },
    ] as never,
  }));
  const list = vi.fn<(query: ListQuery) => void>();
  mockAction(SaleQuery, (action) => {
    const query = queryOf(action);
    list(query);
    return { page: answer(query) };
  });
  return list;
}

async function start(location: string, profile: 'gerente' | 'caixa' = 'gerente'): Promise<Harness> {
  return startPetshop(location, { session: sessionOf(profile) });
}

describe('vendas: a lista', () => {
  it('a frio: filtros, página e ordem do endereço vão à API; o endereço volta igual', async () => {
    const list = mockList(() => pageOf([summary(1)], 1, 40));
    const h = await start('/loja/vendas?vda=mes&vdb=2&vdc=pix&vdd=2&vde=total:desc');
    const sales = screenOf(h) as SalesScope;
    expect(sales).toBeInstanceOf(SalesScope);
    expect(h.history.token).toBe('/loja/vendas?vda=mes&vdb=2&vdc=pix&vdd=2&vde=total:desc');
    expect(list).toHaveBeenCalledWith({ unitId: 1, period: 'mes', sellerId: 2, method: 'pix', page: 1, size: 25, sort: [{ field: 'total', desc: true }] });
    expect(sales.rows[0]).toMatchObject({ id: 1, atLabel: '03/12/2026 14:05', methodsLabel: 'Pix', statusLabel: 'Paga' });
    expect(sales.summaryLabel).toBe('40 vendas · R$ 123,45 recebidos');
    // vendedores: só os que vendem, da unidade
    expect(sales.sellerOptions).toEqual(['Todos os vendedores', 'Bruno Lima']);
    expect(sales.sellerIndex).toBe(1);
    expect(sales.methodIndex).toBe(2);
    h.release();
  });

  it('o endereço é entrada de fora: período e ordem desconhecidos somem', async () => {
    const list = mockList();
    const h = await start('/loja/vendas?vda=ano&vde=senha:asc,total:cima&vdc=cheque');
    expect(h.history.token).toBe('/loja/vendas');
    expect(list).toHaveBeenCalledWith(expect.objectContaining({ period: '7d', sort: [], method: undefined, page: 0 }));
    h.release();
  });

  it('a página além da última: a API devolve a última e o endereço acompanha', async () => {
    mockList((query) => pageOf([summary(1)], Math.min(query.page, 2), 60));
    const h = await start('/loja/vendas?vdd=9');
    expect(h.history.token).toBe('/loja/vendas?vdd=3');
    expect((screenOf(h) as SalesScope).page).toBe(3);
    h.release();
  });

  it('filtro e ordem mudam o endereço (mesmo place); a ordem padrão fica fora dele', async () => {
    const list = mockList((query) => pageOf([summary(1)], query.page, 100));
    const h = await start('/loja/vendas?vdd=3');
    const sales = screenOf(h) as SalesScope;

    await sales.onSelectMethod(4); // crédito
    await h.settle();
    expect(h.history.token).toBe('/loja/vendas?vdc=credito');

    await sales.onGridRequest({ sort: [{ field: 'customerName', desc: false }], page: 1 });
    await h.settle();
    expect(h.history.token).toBe('/loja/vendas?vdc=credito&vde=customerName:asc');

    await sales.onSelectPage(2);
    await h.settle();
    expect(h.history.token).toBe('/loja/vendas?vdc=credito&vdd=2&vde=customerName:asc');

    // coluna que não ordena é descartada; a ordem padrão volta a ficar fora do endereço
    await sales.onGridRequest({ sort: [{ field: 'methodsLabel', desc: false }, { field: 'at', desc: true }], page: 2 });
    await h.settle();
    expect(h.history.token).toBe('/loja/vendas?vdc=credito');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ sort: [], page: 0, method: 'credito' }));

    await sales.periodPicker!.onPick('hoje');
    await h.settle();
    expect(h.history.token).toBe('/loja/vendas?vda=hoje&vdc=credito');
    h.release();
  });

  it('voltar e avançar refazem a lista de cada endereço', async () => {
    const list = mockList();
    const h = await start('/loja/vendas');
    h.history.navigate('/loja/vendas?vda=30d');
    await h.settle();
    expect((screenOf(h) as SalesScope).period).toBe('30d');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ period: '30d' }));
    h.history.navigate('/loja/vendas');
    await h.settle();
    expect((screenOf(h) as SalesScope).period).toBe('7d');
    expect(list).toHaveBeenCalledTimes(3);
    h.release();
  });
});

describe('vendas: o filtro de vendedor', () => {
  it('vendedor do endereço que não vende na unidade: o filtro sai, e a lista e o endereço acompanham', async () => {
    const list = mockList();
    const h = await start('/loja/vendas?vda=30d&vdb=5&vdd=2'); // 5 é veterinária
    const sales = screenOf(h) as SalesScope;
    expect(sales.seller).toBeUndefined();
    expect(sales.sellerIndex).toBe(0);
    expect(h.history.token).toBe('/loja/vendas?vda=30d');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ period: '30d', sellerId: undefined, page: 0 }));
    h.release();
  });

  it('a casca troca a unidade: o vendedor da unidade antiga sai do filtro', async () => {
    const list = mockList();
    const h = await start('/loja/vendas?vdb=2');
    await (h.scope.body as RestrictedScope).onSelectUnit(2);
    await h.settle();
    const sales = screenOf(h) as SalesScope;
    expect(sales.sellerOptions).toEqual(['Todos os vendedores', 'Edu Reis']);
    expect(sales.seller).toBeUndefined();
    expect(h.history.token).toBe('/loja/vendas?lja=2');
    expect(list).toHaveBeenLastCalledWith(expect.objectContaining({ unitId: 2, sellerId: undefined }));
    h.release();
  });
});

describe('vendas: Voltar no meio da carga', () => {
  it('a resposta da carga abandonada não cobre a lista do endereço', async () => {
    mockList((query) => pageOf([summary(query.period === '30d' ? 30 : 7)]));
    const h = await start('/loja/vendas');
    const sales = screenOf(h) as SalesScope;
    const held = holdAction(SaleQuery);
    h.history.navigate('/loja/vendas?vda=30d');
    await h.settle();
    expect(sales.loading).toBe(true);
    h.history.navigate('/loja/vendas'); // a lista de 7 dias está em mãos: nada a buscar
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

describe('vendas: o detalhe', () => {
  const DETAIL: SaleDetail = {
    ...summary(1),
    items: [
      { kind: 'produto', refId: 7, quantity: 1, price: 10000, discount: 0, name: 'Ração', subtotal: 10000 },
      { kind: 'servico', refId: 1, quantity: 1, price: 2845, discount: 500, name: 'Banho', subtotal: 2345 },
    ],
  };

  it('abrir e fechar não refaz a lista; cancelar (gerente) avisa a lista', async () => {
    const list = mockList();
    mockAction(SaleGet, () => ({ sale: DETAIL }));
    const cancel = mockAction(SaleUpdate, () => ({ sale: { ...DETAIL, status: 'cancelada' as const } }));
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
    expect(cancel).toHaveBeenCalledWith(expect.objectContaining({ pathParams: { id: 1 }, body: { status: 'cancelada' } }));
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
    const h = await start('/loja/vendas/detalhe?vta=1', 'caixa');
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

describe('vendas: exportação CSV', () => {
  it('o conteúdo: cabeçalho, valores crus em reais, campos com ponto e vírgula entre aspas, BOM', () => {
    const csv = salesCsv([
      summary(7, { total: 123450, customerName: 'Silva; Filhos "Ltda"', payments: [{ method: 'credito', amount: 123450, installments: 3 }], methods: ['credito'] }),
      summary(8, { total: 5, customerName: '', status: 'cancelada' }),
    ]);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Número;Data;Unidade;Vendedor;Cliente;Itens;Formas;Situação;Total (R$)',
      '7;2026-12-03 14:05;São Paulo;Bruno Lima;"Silva; Filhos ""Ltda""";2;Crédito 3x;Paga;1234,50',
      '8;2026-12-03 14:05;São Paulo;Bruno Lima;;2;Pix;Cancelada;0,05',
      '',
    ]);
  });

  it('a ação busca todas as linhas da consulta e entrega o arquivo ao serviço de salvar', async () => {
    mockList();
    const rows = mockAction(SaleExport, () => ({ rows: { items: [summary(1), summary(2)], total: 2, sum: 24690 } }));
    const saved: { name: string; content: Blob }[] = [];
    FileSaver.INSTANCE.install((name, content) => saved.push({ name, content }));
    const h = await start('/loja/vendas?vda=hoje&vdc=pix&vde=total:asc&vdd=2');
    const sales = screenOf(h) as SalesScope;
    await sales.onExportCsv();
    await h.settle();
    expect(rows).toHaveBeenCalledWith(expect.objectContaining({ queryParams: expect.objectContaining({ periodo: 'hoje', forma: 'pix', sort: 'total:asc' }) }));
    expect(saved).toHaveLength(1);
    expect(saved[0]!.name).toBe('vendas-hoje.csv');
    expect(saved[0]!.content.type).toBe('text/csv;charset=utf-8');
    const text = await saved[0]!.content.text();
    expect(text.split('\r\n')).toHaveLength(4);
    expect(sales.exportNote).toBe('2 vendas exportadas.');
    expect(sales.exporting).toBe(false);
    h.release();
  });
});
