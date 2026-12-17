/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of the product list's criteria and orderings (on each SQL database): the derived stock sums (of a unit or of
 * every unit), the stock status and alert, the tags (all of them), the price range, the search words (name, SKU, EAN
 * and category name, in the language) and the ordering by every `PRODUCT_ORDER_FIELDS` field both ways. Each one
 * against the same computation made here over the beans (`fetchAll` with the levels, the category's and supplier's
 * names), the texts compared with the Portuguese collation (`Intl.Collator`), ties by key; and the writes that change
 * a sort key or a search text (a product's name and SKU, a category's and a supplier's name).
 */
import { describe, expect, it } from 'vitest';
import { InvalidRequestException } from 'wdc-persistence-domain';
import {
  fetchAll,
  PRODUCT_ORDER_FIELDS,
  Product,
  ProductCriteria,
  productOrderBy,
  StockLevelCriteria,
  type Locale,
  type PetshopRepo,
} from 'petshop-backend-domain';
import { normalize } from 'petshop-backend-domain/util/text';
import { openRepo, PV } from './support';

/** A product as the list sees it, computed here. */
interface Row {
  id: number;
  sku: string;
  ean: string;
  name: string;
  tags: string[];
  price: number;
  cost: number;
  active: boolean;
  categoryName: string;
  supplierName: string;
  stock: number;
  minimum: number;
}

/** Every product with its levels, the category's and the supplier's names, in the repository's language. */
async function rows(repo: PetshopRepo, unitId?: number): Promise<Row[]> {
  const levels = unitId === undefined ? null : new StockLevelCriteria().unitId().eq(unitId);
  // prettier-ignore
  const products = await fetchAll(repo.products, new ProductCriteria()
    .withProjection({
      ...repo.products.newProjection(),
      category:    { id: PV.i64, name: PV.str },
      supplier:    { id: PV.i64, name: PV.str },
      stockLevels: PV.singletonList({ quantity: PV.i32, minimum: PV.i32 }, levels),
    }));

  return products.map((p) => ({
    id: p.id!,
    sku: p.sku ?? '',
    ean: p.ean ?? '',
    name: p.name ?? '',
    tags: p.tags ?? [],
    price: p.price!,
    cost: p.cost!,
    active: p.active!,
    categoryName: p.category?.name ?? '',
    supplierName: p.supplier?.name ?? '',
    stock: (p.stockLevels ?? []).reduce((s, l) => s + l.quantity!, 0),
    minimum: (p.stockLevels ?? []).reduce((s, l) => s + l.minimum!, 0),
  }));
}

const statusOf = (r: Row) => (r.stock <= 0 ? 'out_of_stock' : r.stock < r.minimum ? 'low' : 'ok');
const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** The list's order: the field (texts in the collation, an empty one last ascending), then the key. */
function sorted(all: readonly Row[], field: keyof Row, desc: boolean): number[] {
  const compare = (a: Row, b: Row) => {
    const x = a[field];
    const y = b[field];
    if (typeof x === 'string' && typeof y === 'string') {
      if (!x || !y) return x === y ? 0 : x ? -1 : 1;
      return collator.compare(x, y);
    }
    return Number(x) - Number(y);
  };
  return [...all].sort((a, b) => compare(a, b) * (desc ? -1 : 1) || a.id - b.id).map((r) => r.id);
}

/** The keys the criteria fetch, in their order. */
async function ids(repo: PetshopRepo, criteria: ProductCriteria): Promise<number[]> {
  return (await fetchAll(repo.products, criteria.withProjection({ id: PV.i64 }))).map((p) => p.id!);
}

describe('ProductRepository: the list', () => {
  it('derived stock and minimum: the sums of the levels of the unit (stockOf) or of every unit', async () => {
    const { repo } = await openRepo();
    for (const unitId of [undefined, 2]) {
      const expected = new Map((await rows(repo, unitId)).map((r) => [r.id, [r.stock, r.minimum]]));
      // prettier-ignore
      const products = await fetchAll(repo.products, new ProductCriteria()
        .stockOf(unitId)
        .withProjection({ id: PV.i64, stock: PV.i32, minimum: PV.i32 }));

      expect(new Map(products.map((p) => [p.id!, [p.stock, p.minimum]]))).toEqual(expected);
    }
    // a product read by key, of a unit
    // prettier-ignore
    const [one] = await repo.products.fetch(new ProductCriteria()
      .productId().eq(7)
      .stockOf(1)
      .withProjection({ id: PV.i64, stock: PV.i32, stockLevels: PV.singletonList({ unit: { id: PV.i64 }, quantity: PV.i32 }) }), 0, 1);

    expect(one!.stock).toBe((one!.stockLevels ?? []).filter((l) => l.unit?.id === 1).reduce((s, l) => s + l.quantity!, 0));
  });

  it('stock status and alert, of a unit or of every unit; counted and fetched alike', async () => {
    const { repo } = await openRepo();
    for (const unitId of [undefined, 1, 3]) {
      const all = await rows(repo, unitId);
      for (const status of ['ok', 'low', 'out_of_stock'] as const) {
        const expected = all.filter((r) => statusOf(r) === status).map((r) => r.id);
        expect(await ids(repo, new ProductCriteria().stockStatus().eq(status).stockOf(unitId)), `${status} ${unitId}`).toEqual(expected);
        expect(await repo.products.count(new ProductCriteria().stockStatus().eq(status).stockOf(unitId))).toBe(expected.length);
      }
      const alerts = all.filter((r) => statusOf(r) !== 'ok').map((r) => r.id);
      expect(await ids(repo, new ProductCriteria().alert().eq(true).stockOf(unitId))).toEqual(alerts);
      expect(await ids(repo, new ProductCriteria().stockStatus().in(['low', 'out_of_stock']).stockOf(unitId))).toEqual(alerts);
      expect(await repo.products.count(new ProductCriteria().alert().eq(false).stockOf(unitId))).toBe(all.length - alerts.length);
    }
  });

  it('tags: every one of them (or(): any); the price range', async () => {
    const { repo } = await openRepo();
    const all = await rows(repo);
    const has = (r: Row, tags: string[]) => tags.every((t) => r.tags.includes(t));
    for (const tags of [['caes'], ['caes', 'premium'], ['gatos', 'filhote', 'natural'], ['nope']]) {
      expect(await ids(repo, new ProductCriteria().tags().all(tags)), tags.join()).toEqual(all.filter((r) => has(r, tags)).map((r) => r.id));
    }
    const any = all.filter((r) => r.tags.includes('aves') || r.tags.includes('peixes')).map((r) => r.id);
    expect(await ids(repo, new ProductCriteria().tags().or().all(['aves', 'peixes']))).toEqual(any);
    expect(await ids(repo, new ProductCriteria().tags().all([]))).toEqual(all.map((r) => r.id));
    expect(await ids(repo, new ProductCriteria().price().between(1000, 5000))).toEqual(all.filter((r) => r.price >= 1000 && r.price <= 5000).map((r) => r.id));
  });

  it('search: every word in the name, SKU, EAN or category name, in the language, accent- and case-insensitive', async () => {
    const { as } = await openRepo();
    const cases: [Locale, string][] = [
      ['pt-BR', 'ração'],
      ['pt-BR', 'RACAO premium'],
      ['pt-BR', '  Alimentação   cães '],
      ['pt-BR', 'pc-0001'],
      ['pt-BR', '789267'],
      ['pt-BR', '15 kg'],
      ['pt-BR', 'nº'],
      ['en-US', 'food dog'],
      ['it-IT', 'cibo'],
      ['it-IT', 'xyz-nothing'],
    ];
    for (const [locale, q] of cases) {
      const repo = as(locale);
      const words = normalize(q).split(' ').filter(Boolean);
      const expected = (await rows(repo))
        .filter((r) => {
          const text = normalize(`${r.name} ${r.sku} ${r.ean} ${r.categoryName}`);
          return words.every((w) => text.includes(w));
        })
        .map((r) => r.id);
      expect(await ids(repo, new ProductCriteria().search().words(q)), `${locale} ${q}`).toEqual(expected);
      expect(await repo.products.count(new ProductCriteria().search().words(q))).toBe(expected.length);
    }
    expect(await ids(as('pt-BR'), new ProductCriteria().search().words('   '))).toHaveLength(5000);
  });

  it('search: the search texts follow the writes (generated by the database), in the language written', async () => {
    const { as } = await openRepo();
    const pt = as('pt-BR');
    const find = (repo: typeof pt, q: string) => ids(repo, new ProductCriteria().search().words(q));
    await pt.transactions.required(async () => {
      await pt.products.update({ id: 1, name: 'Petisco Ñandú Ærø', ean: '0000999888777' });
    });
    expect(await find(pt, 'nandu AERO')).toEqual([1]);
    expect(await find(pt, '999888')).toEqual([1]);
    // the English name did not change: another language reads its own search text, or the default's
    expect(await find(as('en-US'), 'nandu')).toEqual([]);
    // an empty translation falls back to the default's search text
    const en = as('en-US');
    await en.transactions.required(async () => {
      await en.products.update({ id: 2, name: 'Ñandú treats' });
    });
    await pt.transactions.required(async () => {
      await pt.products.update({ id: 2, name: '' });
    });
    expect(await find(pt, 'ñandu treats')).toEqual([2]);
  });

  it('the ordering by every field, both ways, in each language: the collation for the texts, ties by key', async () => {
    const { as } = await openRepo();
    for (const locale of ['pt-BR', 'en-US', 'it-IT'] as const) {
      const repo = as(locale);
      const all = await rows(repo, 2);
      for (const field of PRODUCT_ORDER_FIELDS) {
        for (const desc of [false, true]) {
          // prettier-ignore
          const criteria = new ProductCriteria()
            .stockOf(2)
            .withOrderBy(productOrderBy([{ field, desc }]));

          expect(await ids(repo, criteria), `${locale} ${field} ${desc}`).toEqual(sorted(all, field as keyof Row, desc));
        }
      }
    }
  });

  it('two terms, a page of the order, and an unknown field', async () => {
    const { repo } = await openRepo();
    const all = await rows(repo);
    const byCategoryThenPrice = [...all].sort((a, b) => collator.compare(a.categoryName, b.categoryName) || b.price - a.price || a.id - b.id).map((r) => r.id);
    // prettier-ignore
    const page = await repo.products.fetch(new ProductCriteria()
      .withOrderBy('categoryName:asc,price:desc')
      .withProjection({ id: PV.i64 }), 100, 25);

    expect(page.map((p) => p.id)).toEqual(byCategoryThenPrice.slice(100, 125));
    await expect(repo.products.fetch(new ProductCriteria().withOrderBy('color:asc'), 0, 10)).rejects.toThrow(/unknown order/);
  });

  it('fetchAndCount: the slice of fetch and the total of count in one read, a slice past the last row included', async () => {
    const { repo } = await openRepo();
    for (const unitId of [undefined, 1]) {
      // prettier-ignore
      const criteria = () => new ProductCriteria()
        .alert().eq(true)
        .stockOf(unitId)
        .withOrderBy('stock:desc')
        .withProjection({ id: PV.i64, stock: PV.i32 });
      const total = await repo.products.count(criteria());
      for (const offset of [0, 20, total, total + 40]) {
        const counted = await repo.products.fetchAndCount(criteria(), offset, 20);
        expect(counted, `${unitId} ${offset}`).toEqual({ items: await repo.products.fetch(criteria(), offset, 20), totalItems: total });
      }
    }
  });

  it('writes keep the sort keys and search texts: a product, a category and a supplier renamed', async () => {
    const { repo, as } = await openRepo();
    const product = Object.assign(new Product(), {
      sku: 'ZZ-9',
      ean: '',
      name: 'Água Ômega Zyxwv 2 kg',
      category: { id: 3 },
      tags: [],
      price: 10,
      cost: 5,
      supplier: { id: 1 },
      active: true,
    });
    await repo.transactions.required(() => repo.products.insert(product));
    // in pt-BR, inserted: first by name among the "agua" ones, found without accents, in every language (the default)
    expect(await ids(repo, new ProductCriteria().search().words('agua zyxwv'))).toEqual([product.id]);
    expect(await ids(as('it-IT'), new ProductCriteria().search().words('ÁGUA ZYXWV'))).toContain(product.id);
    const ordered = await ids(repo, new ProductCriteria().withOrderBy('name:asc'));
    expect(ordered.indexOf(product.id!)).toBe(sorted(await rows(repo), 'name', false).indexOf(product.id!));
    // renamed in Italian: Italian sorts and finds the new name, Portuguese keeps the old one
    const italian = as('it-IT');
    await italian.transactions.required(() =>
      italian.products.update({ id: product.id, name: 'Acqua Qwvyz 10 l', sku: 'AA-1' }, { id: product.id }, { id: PV.i64, name: PV.str, sku: PV.str }),
    );
    expect(await ids(italian, new ProductCriteria().search().words('qwvyz'))).toEqual([product.id]);
    expect(await ids(repo, new ProductCriteria().search().words('qwvyz'))).toEqual([]);
    expect(await ids(repo, new ProductCriteria().search().words('aa-1'))).toEqual([product.id]);
    expect((await ids(repo, new ProductCriteria().withOrderBy('sku:asc')))[0]).toBe(product.id);
    // a category and a supplier renamed: the product's category name and supplier name follow
    await repo.transactions.required(async () => {
      await repo.categories.update({ id: 3, name: '000 Primeira' }, { id: 3 }, { id: PV.i64, name: PV.str });
      await repo.suppliers.update({ id: 1, name: 'Zzz Último' }, { id: 1 }, { id: PV.i64, name: PV.str });
    });
    const all = await rows(repo);
    expect(await ids(repo, new ProductCriteria().withOrderBy('categoryName:asc'))).toEqual(sorted(all, 'categoryName', false));
    expect(await ids(repo, new ProductCriteria().withOrderBy('supplierName:desc'))).toEqual(sorted(all, 'supplierName', true));
    expect(await ids(repo, new ProductCriteria().search().words('primeira'))).toEqual(all.filter((r) => r.categoryName === '000 Primeira').map((r) => r.id));
  });

  it('delete by the derived stock: a product without levels is out of stock; one with levels stays', async () => {
    const { repo } = await openRepo();
    const product = Object.assign(new Product(), {
      sku: 'ZZ-8',
      ean: '',
      name: 'Sem estoque',
      category: { id: 3 },
      tags: [],
      price: 1,
      cost: 1,
      supplier: { id: 1 },
      active: true,
    });
    await repo.transactions.required(() => repo.products.insert(product));
    const byStatus = (id: number) => new ProductCriteria().productId().eq(id).stockStatus().in(['ok', 'low', 'out_of_stock']);
    await expect(repo.transactions.required(() => repo.products.delete(byStatus(1)))).rejects.toThrow(InvalidRequestException);
    expect(await repo.transactions.required(() => repo.products.delete(new ProductCriteria().productId().eq(product.id!).alert().eq(false)))).toBe(0);
    expect(
      await repo.transactions.required(() => repo.products.delete(new ProductCriteria().productId().eq(product.id!).stockStatus().eq('out_of_stock'))),
    ).toBe(1);
    expect(await repo.products.count(new ProductCriteria().productId().eq(product.id!))).toBe(0);
  });
});
