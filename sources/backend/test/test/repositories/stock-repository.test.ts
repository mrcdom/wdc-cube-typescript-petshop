/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of the stock levels and movements (on each SQL database): the composite key, the projections at several
 * depths (the product with its category and supplier, the unit, the user), the derived and related criteria (alerts,
 * expiry, the product's category), the movements' ordering, paging and the RowCap, writes with projection, rollback
 * and the delete guards.
 */
import { describe, expect, it } from 'vitest';
import {
  fetchAll,
  ProductCriteria,
  StockLevelCriteria,
  StockMovementCriteria,
  StockMovementOrderBy,
  UnitCriteria,
  type StockLevel,
  type StockMovement,
} from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { TODAY } from '../support/backends';
import { openRepo, PV } from './support';

describe('StockLevelRepository', () => {
  it('product × unit key; the default projection brings the keys of the relations', async () => {
    const { repo } = await openRepo();
    const level = (await repo.stock.fetchById({ productId: 7, unitId: 2 }))!;
    expect(level).toMatchObject({ product: { id: 7 }, unit: { id: 2 } });
    expect(Object.keys(level.product!)).toEqual(['id']);
    expect(typeof level.quantity).toBe('number');
    expect(typeof level.batch).toBe('string');
    const [same] = await repo.stock.fetch(new StockLevelCriteria().productId().eq(7).unitId().eq(2), 0, 1);
    expect(same).toEqual(level);
    expect(await repo.stock.fetchById({ productId: 7, unitId: 99 })).toBeNull();
  });

  it('projections: the product with its category and supplier, the unit; translatable names in the language', async () => {
    const { as } = await openRepo();
    const deep: StockLevel = {
      quantity: PV.i32,
      product: { id: PV.i64, sku: PV.str, name: PV.str, cost: PV.i32, category: { id: PV.i64, name: PV.str }, supplier: { id: PV.i64, name: PV.str } },
      unit: { id: PV.i64, name: PV.str },
    };
    const pt = (await as('pt-BR').stock.fetchById({ productId: 7, unitId: 1 }, deep))!;
    const en = (await as('en-US').stock.fetchById({ productId: 7, unitId: 1 }, deep))!;
    expect(pt.product!.sku).toMatch(/^PC-/);
    expect(pt.product!.category!.name).toBeTruthy();
    expect(pt.product!.supplier!.name).toBeTruthy();
    expect(pt.unit!.name).toBeTruthy();
    expect(pt.minimum).toBeUndefined();
    expect(en.product!.sku).toBe(pt.product!.sku);
    expect(en.product!.name).not.toBe(pt.product!.name);
    // the keys alone come from the level's columns, the same as the related rows'
    const keys = (await as('pt-BR').stock.fetchById({ productId: 7, unitId: 1 }, { product: { id: PV.i64, category: { id: PV.i64 } } }))!;
    expect(keys.product!.category!.id).toBe(pt.product!.category!.id);
    // a level's product does not bring the product's levels again
    await expect(
      as('pt-BR').stock.fetch(new StockLevelCriteria().withProjection({ product: { id: PV.i64, stockLevels: [{ quantity: PV.i32 }] } }), 0, 1),
    ).rejects.toThrow(InvalidRequestException);
  });

  it('criteria: unit, alerts (derived), expiry and the product category; count agrees with fetch', async () => {
    const { repo } = await openRepo();
    const ofUnit = () => new StockLevelCriteria().unitId().eq(1);
    const all = await fetchAll(repo.stock, ofUnit());
    expect(all.length).toBe(await repo.stock.count(ofUnit()));
    expect(all.length).toBeGreaterThan(RowCap.MAX_ROWS);
    // by key: product, then unit
    expect(all.map((l) => l.product!.id)).toEqual([...all.map((l) => l.product!.id!)].sort((a, b) => a - b));
    const alerts = await fetchAll(repo.stock, ofUnit().alert().eq(true));
    expect(alerts.length).toBe(all.filter((l) => l.quantity! <= 0 || l.quantity! < l.minimum!).length);
    expect(alerts.length).toBeGreaterThan(0);
    expect(await repo.stock.count(ofUnit().alert().eq(false))).toBe(all.length - alerts.length);
    const limit = '2027-01-31';
    expect(await repo.stock.count(ofUnit().expires().le(limit))).toBe(all.filter((l) => l.expires != null && l.expires <= limit).length);
    expect(await repo.stock.count(ofUnit().expires().isNull())).toBe(all.filter((l) => l.expires == null).length);
    const product = (await repo.products.fetchById(7))!;
    // the product's category: the relation filtered by the products' criteria (the levels whose product matches)
    const inCategory = { product: PV.filtered({ id: PV.i64, category: { id: PV.i64 } }, new ProductCriteria().categoryId().in([product.category!.id!])) };
    const ofCategory = await fetchAll(repo.stock, ofUnit().withProjection(inCategory));
    expect(ofCategory.length).toBeGreaterThan(0);
    expect(await repo.stock.count(ofUnit().withProjection(inCategory))).toBe(ofCategory.length);
    expect(await repo.stock.count(ofUnit())).toBeGreaterThan(ofCategory.length);
    expect(ofCategory.every((l) => l.product!.category!.id === product.category!.id)).toBe(true);
    // alternative groups
    const either = new StockLevelCriteria().productId().eq(7).withAnyOf(new StockLevelCriteria().unitId().eq(1), new StockLevelCriteria().unitId().eq(3));
    expect((await fetchAll(repo.stock, either)).map((l) => l.unit!.id)).toEqual([1, 3]);
  });

  it('paging over the composite key and the RowCap', async () => {
    const { repo } = await openRepo();
    const ofUnit = () =>
      new StockLevelCriteria()
        .unitId()
        .eq(2)
        .withProjection({ product: { id: PV.i64 } });
    await expect(repo.stock.fetch(ofUnit())).rejects.toThrow(InvalidRequestException);
    await expect(repo.stock.fetch(ofUnit(), 0, RowCap.MAX_ROWS + 1)).rejects.toThrow(InvalidRequestException);
    const all = await fetchAll(repo.stock, ofUnit());
    expect((await repo.stock.fetch(ofUnit(), 1500, 5)).map((l) => l.product!.id)).toEqual(all.slice(1500, 1505).map((l) => l.product!.id));
    const page = await repo.stock.fetchPage(ofUnit(), 2, 10);
    expect(page.items.map((l) => l.product!.id)).toEqual(all.slice(20, 30).map((l) => l.product!.id));
  });

  it('totals by product: the sums of the levels that match, by product, without the RowCap', async () => {
    const { repo } = await openRepo();
    const ofUnits = () => new StockLevelCriteria().unitId().in([1, 3]);
    const levels = await fetchAll(repo.stock, ofUnits());
    const expected = new Map<number, { productId: number; quantity: number; minimum: number; positive: number }>();
    for (const l of levels) {
      const sum = expected.get(l.product!.id!) ?? { productId: l.product!.id!, quantity: 0, minimum: 0, positive: 0 };
      sum.quantity += l.quantity!;
      sum.minimum += l.minimum!;
      sum.positive += Math.max(0, l.quantity!);
      expected.set(sum.productId, sum);
    }
    const totals = await repo.stock.totalsByProduct(ofUnits());
    expect(totals.length).toBeGreaterThan(RowCap.MAX_ROWS);
    expect(totals).toEqual([...expected.values()].sort((a, b) => a.productId - b.productId));
    expect(await repo.stock.totalsByProduct(new StockLevelCriteria().productId().eq(-1))).toEqual([]);
  });

  it('every product has a level in every unit (the seed): count with the same conditions', async () => {
    const { repo } = await openRepo();
    // no mapping has a collection of levels yet (Product.stockLevels comes with the catalog subject)
    const units = await fetchAll(repo.units, new UnitCriteria());
    for (const unit of units) expect(await repo.stock.count(new StockLevelCriteria().unitId().eq(unit.id!).productId().eq(7))).toBe(1);
  });

  it('update writes the projected fields that changed; expiry cleared; insert; rollback; delete guards', async () => {
    const { repo } = await openRepo();
    const key = { productId: 7, unitId: 2 };
    const level = (await repo.stock.fetchById(key))!;
    const other = await repo.stock.fetchById({ productId: 7, unitId: 1 });
    // only the quantity is projected: the batch stays
    await repo.transactions.required(() => repo.stock.update({ ...level, quantity: level.quantity! + 3, batch: 'IGNORED' }, level, { quantity: PV.i32 }));
    const after = (await repo.stock.fetchById(key))!;
    expect(after).toEqual({ ...level, quantity: level.quantity! + 3 });
    expect(await repo.stock.fetchById({ productId: 7, unitId: 1 })).toEqual(other);
    // nothing changed: nothing written
    expect(await repo.transactions.required(() => repo.stock.update({ ...after }, after))).toBe(false);
    // the expiry set, then cleared (absent in the new bean, projected)
    await repo.transactions.required(() => repo.stock.update({ ...after, expires: '2027-03-04', minimum: 9 }, after));
    expect((await repo.stock.fetchById(key))!).toMatchObject({ expires: '2027-03-04', minimum: 9 });
    const dated = (await repo.stock.fetchById(key))!;
    const cleared: StockLevel = { ...dated };
    delete cleared.expires;
    await repo.transactions.required(() => repo.stock.update(cleared, dated, repo.stock.newProjection()));
    expect((await repo.stock.fetchById(key))!.expires).toBeUndefined();
    // a new product's level (the seed has every product in every unit: delete one first)
    await repo.transactions.required(() => repo.stock.delete(new StockLevelCriteria().productId().eq(8).unitId().eq(4)));
    expect(await repo.stock.fetchById({ productId: 8, unitId: 4 })).toBeNull();
    await repo.transactions.required(() => repo.stock.insert({ product: { id: 8 }, unit: { id: 4 }, quantity: 5, minimum: 2 }));
    expect(await repo.stock.fetchById({ productId: 8, unitId: 4 })).toEqual({ product: { id: 8 }, unit: { id: 4 }, quantity: 5, minimum: 2, batch: '' });
    // a rolled back update leaves nothing behind
    await expect(
      repo.transactions.required(async () => {
        await repo.stock.update({ product: { id: 8 }, unit: { id: 4 }, quantity: 99 }, null, { quantity: PV.i32 });
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect((await repo.stock.fetchById({ productId: 8, unitId: 4 }))!.quantity).toBe(5);
    // the key is required; a delete without a criterion is refused
    await expect(repo.stock.update({ product: { id: 8 }, quantity: 1 })).rejects.toThrow(InvalidRequestException);
    await expect(repo.stock.insert({ unit: { id: 1 }, quantity: 1 })).rejects.toThrow(InvalidRequestException);
    await expect(repo.stock.delete(new StockLevelCriteria())).rejects.toThrow(InvalidRequestException);
  });
});

describe('StockMovementRepository', () => {
  it('most recent first (ties by key); the product, the unit and the user as relations', async () => {
    const { repo } = await openRepo();
    const criteria = () => new StockMovementCriteria().unitId().eq(1).withOrderBy(StockMovementOrderBy.MOST_RECENT_FIRST);
    const movements = await fetchAll(repo.stockMovements, criteria());
    expect(movements.length).toBe(await repo.stockMovements.count(criteria()));
    expect(movements.length).toBeGreaterThan(0);
    for (let i = 1; i < movements.length; i++) {
      const [a, b] = [movements[i - 1]!, movements[i]!];
      expect(a.at! > b.at! || (a.at === b.at && a.id! < b.id!)).toBe(true);
    }
    expect(Object.keys(movements[0]!).sort()).toEqual(['at', 'id', 'kind', 'product', 'quantity', 'unit', 'user']);
    const deep: StockMovement = { id: PV.i64, product: { id: PV.i64, sku: PV.str }, unit: { id: PV.i64, name: PV.str }, user: { id: PV.i64, login: PV.str } };
    const [first] = await repo.stockMovements.fetch(criteria().withProjection(deep), 0, 1);
    expect(first!.id).toBe(movements[0]!.id);
    expect(first!.product!.sku).toMatch(/^PC-/);
    expect(first!.unit!.name).toBeTruthy();
    expect(first!.user!.login).toBeTruthy();
    // paging in the same order
    expect((await repo.stockMovements.fetch(criteria(), 3, 4)).map((m) => m.id)).toEqual(movements.slice(3, 7).map((m) => m.id));
    // an unknown order is refused
    await expect(repo.stockMovements.fetch(new StockMovementCriteria().withOrderBy('NOPE'), 0, 1)).rejects.toThrow(InvalidRequestException);
  });

  it('insert gives the id; the product may be gone (no foreign key); update with projection; rollback; delete guard', async () => {
    const { repo } = await openRepo();
    const movement: StockMovement = { product: { id: 999_999 }, unit: { id: 2 }, kind: 'adjustment', quantity: -4, at: `${TODAY}T11:30`, user: { id: 1 } };
    await repo.transactions.required(() => repo.stockMovements.insert(movement));
    expect(movement.id).toBeGreaterThan(0);
    const stored = (await repo.stockMovements.fetchById(movement.id!))!;
    expect(stored).toEqual(movement);
    // the product's data asked for: there is no row, the product keeps its key
    const deep = (await repo.stockMovements.fetchById(movement.id!, { id: PV.i64, product: { id: PV.i64, sku: PV.str } }))!;
    expect(deep.product).toEqual({ id: 999_999 });
    await repo.transactions.required(() => repo.stockMovements.update({ ...stored, quantity: 4, kind: 'in' }, stored, { quantity: PV.i32 }));
    expect((await repo.stockMovements.fetchById(movement.id!))!).toMatchObject({ quantity: 4, kind: 'adjustment' });
    const lost: StockMovement = { ...movement, id: undefined };
    await expect(
      repo.transactions.required(async () => {
        await repo.stockMovements.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.stockMovements.fetchById(lost.id!)).toBeNull();
    await expect(repo.stockMovements.delete(new StockMovementCriteria())).rejects.toThrow(InvalidRequestException);
    expect(await repo.transactions.required(() => repo.stockMovements.delete(new StockMovementCriteria().movementId().eq(movement.id!)))).toBe(1);
    expect(await repo.stockMovements.fetchById(movement.id!)).toBeNull();
  });
});
