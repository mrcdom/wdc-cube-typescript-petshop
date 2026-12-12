/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of `CategoryRepository` and `ProductRepository` (on each SQL database): the tree both ways (parent, children),
 * the attributes as a translatable list and the relations (child tables, in cascade), the derived product count, the
 * product's category, supplier and stock levels, the products' conditions reused in a category's collection, paging
 * and the RowCap, insert/update with projection, rollback and the delete guards.
 */
import { describe, expect, it } from 'vitest';
import {
  Category,
  CategoryCriteria,
  CategoryRepository,
  fetchAll,
  Product,
  ProductCriteria,
  ProductRepository,
  StockLevelCriteria,
} from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { openRepo, PV } from './support';

const attributes = PV.singletonList({ position: PV.i32, name: PV.str });
const relations = PV.singletonList({ position: PV.i32, kind: 'is_a' as const, target: { id: PV.i64, name: PV.str } });

describe('CategoryRepository', () => {
  it('newProjection: the scalar fields and the parent key; fetchById with it and with a projection', async () => {
    const { repo } = await openRepo();
    const root = (await repo.categories.fetchById(1))!;
    // a root category: no parent (a null key reads as no relation)
    expect(Object.keys(root).sort()).toEqual(
      Object.keys(CategoryRepository.newProjection())
        .filter((k) => k !== 'parent')
        .sort(),
    );
    expect(root.parent).toBeUndefined();
    expect((await repo.categories.fetchById(1, { id: PV.i64, name: PV.str }))!).toEqual({ id: 1, name: root.name });
    expect(await repo.categories.fetchById(999_999)).toBeNull();
  });

  it('the tree both ways: the parent and the children (a collection filtered by the categories conditions)', async () => {
    const { repo } = await openRepo();
    const projection: Category = {
      id: PV.i64,
      name: PV.str,
      parent: { id: PV.i64, name: PV.str },
      children: PV.singletonList({ id: PV.i64, parent: { id: PV.i64 } }),
    };
    const all = await fetchAll(repo.categories, new CategoryCriteria().withProjection(projection));
    expect(all.length).toBe(await repo.categories.count(new CategoryCriteria()));
    const byId = new Map(all.map((c) => [c.id!, c]));
    for (const c of all) {
      expect(c.children!.every((child) => child.parent?.id === c.id)).toBe(true);
      expect(c.children!.map((child) => child.id)).toEqual(all.filter((x) => x.parent?.id === c.id).map((x) => x.id));
      if (c.parent?.id != null) expect(c.parent.name).toBe(byId.get(c.parent.id)!.name);
    }
    const root = all.find((c) => c.children!.length > 1)!;
    const one = root.children![0]!.id!;
    const [filtered] = await repo.categories.fetch(
      new CategoryCriteria()
        .categoryId()
        .eq(root.id!)
        .withProjection({ id: PV.i64, children: PV.singletonList({ id: PV.i64 }, new CategoryCriteria().categoryId().eq(one)) }),
      0,
      1,
    );
    expect(filtered!.children).toEqual([{ id: one }]);
  });

  it('the attributes in the language: its own list when the category has one, otherwise the default', async () => {
    const { as } = await openRepo();
    const read = async (locale: 'pt-BR' | 'en-US' | 'it-IT') => (await as(locale).categories.fetchById(1, { id: PV.i64, attributes }))!.attributes!;
    const [pt, en, it] = [await read('pt-BR'), await read('en-US'), await read('it-IT')];
    expect(pt.length).toBeGreaterThan(0);
    expect(pt.map((a) => a.position)).toEqual(pt.map((_, i) => i + 1));
    expect(pt.map((a) => a.name)).not.toEqual(en.map((a) => a.name));
    expect(it.map((a) => a.name)).not.toEqual(en.map((a) => a.name));
  });

  it('derived: the count of the own products agrees with the products of the category', async () => {
    const { repo } = await openRepo();
    const all = await fetchAll(repo.categories, new CategoryCriteria().withProjection({ id: PV.i64, productCount: PV.i32 }));
    let total = 0;
    for (const c of all.slice(0, 25)) expect(c.productCount).toBe(await repo.products.count(new ProductCriteria().categoryId().eq(c.id!)));
    for (const c of all) total += c.productCount!;
    expect(total).toBe(await repo.products.count(new ProductCriteria()));
  });

  it("the products' conditions filter a category's products", async () => {
    const { repo } = await openRepo();
    const [leaf] = (await fetchAll(repo.categories, new CategoryCriteria().withProjection({ id: PV.i64, productCount: PV.i32 }))).filter(
      (c) => c.productCount! > 2,
    );
    const products = PV.singletonList({ id: PV.i64, active: PV.bool, category: { id: PV.i64 } }, new ProductCriteria().active().eq(true));
    const [category] = await repo.categories.fetch(new CategoryCriteria().categoryId().eq(leaf!.id!).withProjection({ id: PV.i64, products }), 0, 1);
    expect(category!.products!.length).toBe(await repo.products.count(new ProductCriteria().categoryId().eq(leaf!.id!).active().eq(true)));
    expect(category!.products!.every((p) => p.active && p.category?.id === leaf!.id)).toBe(true);
  });

  it('insert with the lists in cascade; a write changes the language list and keeps the others', async () => {
    const { as } = await openRepo();
    const [pt, en] = [as('pt-BR'), as('en-US')];
    const projection = { ...CategoryRepository.newProjection(), attributes, relations };
    const created: Category = {
      id: 900,
      parent: { id: 1 },
      name: 'Categoria nova',
      attributes: [{ name: 'Cor' }, { name: 'Tamanho' }],
      relations: [{ kind: 'compatible_with', target: { id: 2 } }],
    };
    await pt.transactions.required(() => pt.categories.insert(created));
    const stored = (await pt.categories.fetchById(900, projection))!;
    expect(stored).toMatchObject({ id: 900, parent: { id: 1 }, name: 'Categoria nova' });
    expect(stored.attributes!.map((a) => a.name)).toEqual(['Cor', 'Tamanho']);
    expect(stored.relations).toEqual([{ position: 1, kind: 'compatible_with', target: { id: 2, name: expect.any(String) } }]);
    // a new record counts for the default language too
    expect((await en.categories.fetchById(900, projection))!.attributes!.map((a) => a.name)).toEqual(['Cor', 'Tamanho']);
    // in English: the English list changes, the Portuguese one stays
    const seen = (await en.categories.fetchById(900, projection))!;
    const english = { ...seen, name: 'New category', attributes: [{ name: 'Color' }, { name: 'Size' }, { name: 'Weight' }] };
    expect(await en.transactions.required(() => en.categories.update(english, seen, projection))).toBe(true);
    expect((await en.categories.fetchById(900, projection))!.attributes!.map((a) => a.name)).toEqual(['Color', 'Size', 'Weight']);
    expect((await pt.categories.fetchById(900, projection))!).toMatchObject({ name: 'Categoria nova', attributes: [{ name: 'Cor' }, { name: 'Tamanho' }] });
    // a shorter list in Portuguese: the English one stays
    const ptSeen = (await pt.categories.fetchById(900, projection))!;
    await pt.transactions.required(() => pt.categories.update({ ...ptSeen, attributes: [{ name: 'Cor' }] }, ptSeen, projection));
    expect((await pt.categories.fetchById(900, projection))!.attributes!.map((a) => a.name)).toEqual(['Cor']);
    expect((await en.categories.fetchById(900, projection))!.attributes!.map((a) => a.name)).toEqual(['Color', 'Size', 'Weight']);
    // nothing changed: nothing written; the relations projected and changed: rewritten
    const again = (await pt.categories.fetchById(900, projection))!;
    expect(await pt.transactions.required(() => pt.categories.update({ ...again }, again, projection))).toBe(false);
    await pt.transactions.required(() => pt.categories.update({ ...again, relations: [] }, again, { id: PV.i64, relations }));
    expect((await pt.categories.fetchById(900, projection))!.relations).toEqual([]);
  });

  it('delete: refused without a criterion and for a category with products; with one, takes the lists along', async () => {
    const { repo } = await openRepo();
    await expect(repo.categories.delete(new CategoryCriteria())).rejects.toThrow(InvalidRequestException);
    const [used] = await repo.products.fetch(new ProductCriteria().withProjection({ id: PV.i64, category: { id: PV.i64 } }), 0, 1);
    await expect(repo.transactions.required(() => repo.categories.delete(new CategoryCriteria().categoryId().eq(used!.category!.id!)))).rejects.toThrow(
      InvalidRequestException,
    );
    const created: Category = { id: 901, parent: {}, name: 'To delete', attributes: [{ name: 'A' }], relations: [{ kind: 'is_a', target: { id: 1 } }] };
    await repo.transactions.required(() => repo.categories.insert(created));
    expect(await repo.transactions.required(() => repo.categories.delete(new CategoryCriteria().categoryId().eq(901)))).toBe(1);
    expect(await repo.categories.fetchById(901)).toBeNull();
    // the lists went with it: a category with the same key starts empty
    await repo.transactions.required(() => repo.categories.insert({ id: 901, parent: {}, name: 'Again' }));
    expect((await repo.categories.fetchById(901, { id: PV.i64, attributes, relations }))!).toEqual({ id: 901, attributes: [], relations: [] });
  });
});

describe('ProductRepository', () => {
  it('newProjection: the scalar fields, the tags and the keys of the relations', async () => {
    const { repo } = await openRepo();
    const product = (await repo.products.fetchById(1))!;
    expect(Object.keys(product).sort()).toEqual(Object.keys(ProductRepository.newProjection()).sort());
    expect(product.category).toEqual({ id: expect.any(Number) });
    expect(product.supplier).toEqual({ id: expect.any(Number) });
    expect(Array.isArray(product.tags)).toBe(true);
    expect(await repo.products.fetchById(999_999)).toBeNull();
  });

  it('relations: the category (with its parent), the supplier and the stock levels (filtered by unit)', async () => {
    const { repo } = await openRepo();
    const projection: Product = {
      id: PV.i64,
      category: { id: PV.i64, name: PV.str, parent: { id: PV.i64 } },
      supplier: { id: PV.i64, name: PV.str },
      stockLevels: PV.singletonList({ unit: { id: PV.i64, name: PV.str }, quantity: PV.i32, minimum: PV.i32 }),
    };
    const products = await repo.products.fetch(new ProductCriteria().withProjection(projection), 0, 20);
    for (const p of products) {
      expect(p.category!.name).toBe((await repo.categories.fetchById(p.category!.id!))!.name);
      expect(p.supplier!.name).toBe((await repo.suppliers.fetchById(p.supplier!.id!))!.name);
      const levels = await fetchAll(repo.stock, new StockLevelCriteria().productId().eq(p.id!));
      expect(p.stockLevels!.map((l) => [l.unit!.id, l.quantity, l.minimum])).toEqual(levels.map((l) => [l.unit!.id, l.quantity, l.minimum]));
    }
    const [one] = await repo.products.fetch(
      new ProductCriteria()
        .productId()
        .eq(1)
        .withProjection({ id: PV.i64, stockLevels: PV.singletonList({ unit: { id: PV.i64 } }, new StockLevelCriteria().unitId().eq(2)) }),
      0,
      1,
    );
    expect(one!.stockLevels).toEqual([{ unit: { id: 2 } }]);
  });

  it('the name in the language: read and filtered in it', async () => {
    const { as } = await openRepo();
    const [pt, en] = [(await as('pt-BR').products.fetchById(1))!, (await as('en-US').products.fetchById(1))!];
    expect(pt.name).not.toBe(en.name);
    expect(await as('pt-BR').products.count(new ProductCriteria().productId().eq(1).name().eq(pt.name!))).toBe(1);
    expect(await as('en-US').products.count(new ProductCriteria().productId().eq(1).name().eq(pt.name!))).toBe(0);
  });

  it('paging over the key and the RowCap', async () => {
    const { repo } = await openRepo();
    const criteria = () => new ProductCriteria().withProjection({ id: PV.i64 });
    const all = await fetchAll(repo.products, criteria());
    expect(all.length).toBe(await repo.products.count(new ProductCriteria()));
    expect(all.length).toBeGreaterThan(RowCap.MAX_ROWS);
    expect((await repo.products.fetch(criteria(), 2600, 40)).map((p) => p.id)).toEqual(all.slice(2600, 2640).map((p) => p.id));
    await expect(repo.products.fetch(criteria())).rejects.toThrow(InvalidRequestException);
  });

  it('insert and update with projection (translatable name, tags), rollback', async () => {
    const { as } = await openRepo();
    const [pt, en] = [as('pt-BR'), as('en-US')];
    const created: Product = {
      sku: 'PC-TEST',
      ean: '7891000100103',
      name: 'Produto novo',
      category: { id: 12 },
      tags: ['caes', 'premium'],
      price: 1000,
      cost: 600,
      supplier: { id: 1 },
      active: true,
    };
    await pt.transactions.required(() => pt.products.insert(created));
    const projection = ProductRepository.newProjection();
    const stored = (await pt.products.fetchById(created.id!, projection))!;
    expect(stored).toMatchObject({ sku: 'PC-TEST', name: 'Produto novo', tags: ['caes', 'premium'], category: { id: 12 }, supplier: { id: 1 } });
    expect(stored.line).toBeUndefined();
    expect((await en.products.fetchById(created.id!))!.name).toBe('Produto novo');
    // English: the English name changes, the Portuguese one stays; only the projected fields are written
    const seen = (await en.products.fetchById(created.id!, projection))!;
    await en.transactions.required(() => en.products.update({ ...seen, name: 'New product', price: 1 }, seen, { id: PV.i64, name: PV.str }));
    expect((await en.products.fetchById(created.id!))!).toMatchObject({ name: 'New product', price: 1000 });
    expect((await pt.products.fetchById(created.id!))!.name).toBe('Produto novo');
    const again = (await pt.products.fetchById(created.id!, projection))!;
    expect(await pt.transactions.required(() => pt.products.update({ ...again }, again, projection))).toBe(false);
    await pt.transactions.required(() => pt.products.update({ ...again, tags: ['gatos'], active: false }, again, projection));
    expect((await pt.products.fetchById(created.id!))!).toMatchObject({ tags: ['gatos'], active: false });
    // a rolled back insert leaves nothing behind
    const lost: Product = { ...created, id: undefined, sku: 'PC-LOST' };
    await expect(
      pt.transactions.required(async () => {
        await pt.products.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await pt.products.fetchById(lost.id!)).toBeNull();
  });

  it('delete: refused without a criterion and for a product with stock levels', async () => {
    const { repo } = await openRepo();
    await expect(repo.products.delete(new ProductCriteria())).rejects.toThrow(InvalidRequestException);
    await expect(repo.transactions.required(() => repo.products.delete(new ProductCriteria().productId().eq(1)))).rejects.toThrow(InvalidRequestException);
    const created: Product = {
      sku: 'PC-DEL',
      ean: '',
      name: 'To delete',
      category: { id: 12 },
      tags: [],
      price: 1,
      cost: 1,
      supplier: { id: 1 },
      active: true,
    };
    await repo.transactions.required(() => repo.products.insert(created));
    expect(await repo.transactions.required(() => repo.products.delete(new ProductCriteria().productId().eq(created.id!)))).toBe(1);
    expect(await repo.products.fetchById(created.id!)).toBeNull();
  });
});
