/*
 * As partes puras extraídas dos presenters do PDV, das vendas e da raiz: carrinho e busca do PDV,
 * consulta da lista de vendas, lista de places e virada do dia.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  cartDiscount,
  cartItemsOf,
  cartQuantity,
  itemsEdited,
  itemsWithHit,
  itemsWithout,
  resultsResized,
  reuseLines,
  searchResultsOf,
  type PosProductHit,
  type SearchHit,
} from 'petshop-frontend-presentation/pos';
import { clampSalesPage, normalizeSalesSort, salesQueryOf, salesSignature, sellerOptionsOf, type SaleItemLine } from 'petshop-frontend-presentation/sales';
import { appPlaces, DayWatch, RootKeys } from 'petshop-frontend-presentation/root';
import type { Service } from 'petshop-shared-api';

function line(key: string, over: Partial<SaleItemLine> = {}): SaleItemLine {
  return {
    key,
    kind: 'product',
    refId: Number(key) + 1,
    name: `item ${key}`,
    kindLabel: 'Produto',
    quantity: 1,
    price: 1000,
    priceLabel: '',
    discount: 0,
    discountAmount: 0,
    discountLabel: '',
    subtotal: 1000,
    subtotalLabel: '',
    ...over,
  };
}

function hit(over: Partial<SearchHit>): SearchHit {
  return { key: 'p1', kind: 'product', refId: 1, name: 'x', detail: '', price: 1000, priceLabel: '', stockLabel: '', available: true, ...over };
}

const BANHO: Service = { id: 7, category: 'bath', name: 'Banho', minutes: 60, prices: { S: 4000, M: 5000, L: 6000, XL: 7000 }, color: '#00f' };
const HOTEL: Service = { id: 8, category: 'boarding', name: 'Banho e hotel', minutes: 60, prices: { S: 1, M: 1, L: 1, XL: 1 }, color: '#f00' };

function product(id: number, ean: string): PosProductHit {
  return { id, name: `P${id}`, sku: `S${id}`, ean, price: 100, stock: 1, active: true, categoryName: 'c' };
}

describe('PDV: carrinho (pos-cart)', () => {
  it('os itens saem das linhas só com o que a API recebe', () => {
    expect(cartItemsOf([line('0', { quantity: 2, discount: 50 })])).toEqual([{ kind: 'product', refId: 1, quantity: 2, discount: 50 }]);
  });

  it('um produto já no carrinho soma 1; novo entra no fim; serviço leva o porte', () => {
    const lines = [line('0')];
    expect(itemsWithHit(lines, hit({ refId: 1 }), 'M')).toEqual([{ kind: 'product', refId: 1, quantity: 2, discount: 0 }]);
    expect(itemsWithHit(lines, hit({ refId: 9 }), 'M')[1]).toEqual({ kind: 'product', refId: 9, quantity: 1, discount: 0 });
    expect(itemsWithHit(lines, hit({ kind: 'service', refId: 7 }), 'L')[1]).toEqual({ kind: 'service', refId: 7, quantity: 1, discount: 0, size: 'L' });
  });

  it('o mesmo serviço em outro preço é outra linha', () => {
    const lines = [line('0', { kind: 'service', refId: 7, price: 5000 })];
    expect(itemsWithHit(lines, hit({ kind: 'service', refId: 7, price: 5000 }), 'M')).toHaveLength(1);
    expect(itemsWithHit(lines, hit({ kind: 'service', refId: 7, price: 6000 }), 'L')).toHaveLength(2);
  });

  it('quantidade e desconto digitados são normalizados', () => {
    expect([cartQuantity(0), cartQuantity(2.7), cartQuantity(5000), cartQuantity(Number.NaN)]).toEqual([1, 2, 999, 1]);
    expect([cartDiscount(1.234), cartDiscount(-3), cartDiscount(Number.NaN)]).toEqual([123, 0, 0]);
  });

  it('editar e remover mexem só na linha da chave', () => {
    const lines = [line('0'), line('1')];
    expect(itemsEdited(lines, '1', 3, 20)[1]).toEqual({ kind: 'product', refId: 2, quantity: 3, discount: 20 });
    expect(itemsEdited(lines, '1', 3, 20)[0]!.quantity).toBe(1);
    expect(itemsWithout(lines, '0').map((item) => item.refId)).toEqual([2]);
  });

  it('as linhas iguais são reaproveitadas (a mesma identidade); as mudadas, não', () => {
    const before = [line('0'), line('1')];
    const after = reuseLines(before, [line('0'), line('1', { quantity: 2 }), line('2')]);
    expect(after[0]).toBe(before[0]);
    expect(after[1]).not.toBe(before[1]);
    expect(after).toHaveLength(3);
  });
});

describe('PDV: busca (pos-cart)', () => {
  it('texto curto não busca', () => {
    expect(searchResultsOf('a', [product(1, '1')], [BANHO], 'M')).toEqual([]);
  });

  it('o EAN exato vem primeiro; os serviços de balcão que casam (sem acento) vêm depois', () => {
    const results = searchResultsOf('789', [product(1, '000'), product(2, '789')], [BANHO, HOTEL], 'M');
    expect(results.map((r) => r.key)).toEqual(['p2', 'p1']);
    const services = searchResultsOf('BÁNHO', [], [BANHO, HOTEL], 'S');
    expect(services.map((r) => [r.key, r.price])).toEqual([['s7', 4000]]);
  });

  it('trocar o porte reprecifica só os serviços', () => {
    const results = [hit({ key: 'p1' }), hit({ key: 's7', kind: 'service', refId: 7, price: 5000 })];
    const resized = resultsResized(results, [BANHO], 'L');
    expect(resized[0]).toBe(results[0]);
    expect(resized[1]!.price).toBe(6000);
  });
});

describe('Vendas: consulta (sales-query)', () => {
  const filter = { period: 'today', seller: 3, method: undefined, page: 2, sort: [] };

  it('a consulta conta a página a partir de 0', () => {
    expect(salesQueryOf(4, filter)).toEqual({ unitId: 4, period: 'today', sellerId: 3, method: undefined, page: 1, size: 25, sort: [] });
  });

  it('a assinatura muda com a unidade, o filtro e o dia', () => {
    const base = salesSignature(4, filter, '2026-01-01');
    expect(salesSignature(4, { ...filter }, '2026-01-01')).toBe(base);
    expect(salesSignature(5, filter, '2026-01-01')).not.toBe(base);
    expect(salesSignature(4, { ...filter, page: 3 }, '2026-01-01')).not.toBe(base);
    expect(salesSignature(4, filter, '2026-01-02')).not.toBe(base);
  });

  it('a ordem aceita só colunas ordenáveis, no máximo duas; a padrão vira vazia', () => {
    expect(normalizeSalesSort([{ field: 'at', desc: true }])).toEqual([]);
    expect(
      normalizeSalesSort([
        { field: 'nope', desc: false },
        { field: 'total', desc: false },
      ]),
    ).toEqual([{ field: 'total', desc: false }]);
    expect(normalizeSalesSort(['id', 'total', 'status'].map((field) => ({ field, desc: false })))).toHaveLength(2);
  });

  it('a página fica entre 1 e a última', () => {
    expect([clampSalesPage(0, 5), clampSalesPage(9, 5), clampSalesPage(2.9, 5), clampSalesPage(Number.NaN, 5)]).toEqual([1, 5, 2, 1]);
  });

  it('vendedores: só perfis de venda da unidade, em ordem de nome', () => {
    const users = [
      { id: 1, name: 'Zé', profile: 'cashier', unitIds: [4] },
      { id: 2, name: 'Ana', profile: 'manager', unitIds: [4, 5] },
      { id: 3, name: 'Bia', profile: 'veterinarian', unitIds: [4] },
      { id: 4, name: 'Cid', profile: 'receptionist', unitIds: [5] },
    ];
    expect(sellerOptionsOf(users, 4, (a, b) => a.localeCompare(b))).toEqual([
      { id: 2, label: 'Ana' },
      { id: 1, label: 'Zé' },
    ]);
  });
});

describe('Raiz: places e virada do dia', () => {
  it('a lista de places não repete e não inclui a raiz', () => {
    const places = appPlaces();
    expect(new Set(places).size).toBe(places.length);
    expect(places).not.toContain(RootKeys.place);
  });

  it('a virada avisa os assinantes uma vez por dia novo, e o cancelamento tira o assinante', () => {
    const days = new DayWatch('2026-01-01');
    const listener = vi.fn();
    const stop = days.watch(listener);
    days.check('2026-01-01');
    expect(listener).not.toHaveBeenCalled();
    days.check('2026-01-02');
    days.check('2026-01-02');
    expect(listener).toHaveBeenCalledExactlyOnceWith('2026-01-02');
    stop();
    days.check('2026-01-03');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
