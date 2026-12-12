/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of `SupplierRepository` and `PurchaseOrderRepository` (on each SQL database): projections at several depths,
 * relations both ways (order → supplier, unit, items → product; supplier → contacts, products, orders), the orders'
 * conditions reused in a supplier's collection, ordering, paging, insert/update with projection and the contacts and
 * items in cascade, rollback, delete guards, the projection check.
 */
import { describe, expect, it } from 'vitest';
import {
  fetchAll,
  ProductCriteria,
  PurchaseOrderCriteria,
  PurchaseOrderOrderBy,
  PurchaseOrderRepository,
  SupplierCriteria,
  SupplierRepository,
  type PurchaseOrder,
  type Supplier,
} from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { TODAY } from '../support/backends';
import { openRepo, PV } from './support';

type Repo = Awaited<ReturnType<typeof openRepo>>['repo'];

/** A supplier with orders in more than one status (seed data). */
async function supplierWithMixedOrders(repo: Repo): Promise<Supplier> {
  const all = await fetchAll(repo.suppliers, new SupplierCriteria().withProjection({ id: PV.i64, orders: PV.singletonList({ id: PV.i64, status: 'draft' }) }));
  const found = all.find((s) => new Set((s.orders ?? []).map((o) => o.status)).size > 1);
  if (!found) throw new Error('no supplier with orders in two statuses in the seed');
  return found;
}

/** Two active products of a supplier (seed data). */
async function productsOf(repo: Repo, supplierId: number): Promise<number[]> {
  const products = await fetchAll(repo.products, new ProductCriteria().supplierId().eq(supplierId).active().eq(true));
  return products.slice(0, 2).map((p) => p.id!);
}

describe('SupplierRepository', () => {
  it('newProjection: the scalar fields; fetchById with it and with a projection', async () => {
    const { repo } = await openRepo();
    const supplier = (await repo.suppliers.fetchById(1))!;
    expect(Object.keys(supplier).sort()).toEqual(Object.keys(SupplierRepository.newProjection()).sort());
    expect((await repo.suppliers.fetchById(1, { id: PV.i64, name: PV.str }))!).toEqual({ id: 1, name: supplier.name });
    expect(await repo.suppliers.fetchById(999_999)).toBeNull();
  });

  it('projections at several depths: contacts, products, orders with their unit and items with the product', async () => {
    const { repo } = await openRepo();
    const deep: Supplier = {
      id: PV.i64,
      name: PV.str,
      contacts: PV.singletonList({ position: PV.i32, name: PV.str, phone: PV.str, email: PV.str }),
      products: PV.singletonList({ id: PV.i64, name: PV.str, sku: PV.str }),
      orders: PV.singletonList({
        id: PV.i64,
        unit: { id: PV.i64, name: PV.str },
        items: PV.singletonList({ position: PV.i32, product: { id: PV.i64, name: PV.str, supplier: { id: PV.i64 } }, quantity: PV.i32, cost: PV.i32 }),
      }),
    };
    const suppliers = await repo.suppliers.fetch(new SupplierCriteria().withProjection(deep), 0, 20);
    expect(suppliers).toHaveLength(20);
    for (const s of suppliers) {
      expect(s.contacts!.length).toBeGreaterThan(0);
      expect(s.contacts!.map((c) => c.position)).toEqual(s.contacts!.map((_, i) => i + 1));
      const products = await fetchAll(repo.products, new ProductCriteria().supplierId().eq(s.id!));
      expect((s.products ?? []).map((p) => p.id)).toEqual(products.map((p) => p.id));
      expect((s.products ?? []).map((p) => p.name)).toEqual(products.map((p) => p.name));
      const orders = await fetchAll(repo.purchaseOrders, new PurchaseOrderCriteria().supplierId().eq(s.id!));
      expect((s.orders ?? []).map((o) => o.id)).toEqual(orders.map((o) => o.id));
      for (const order of s.orders ?? []) {
        expect(order.unit?.name).toBe((await repo.units.fetchById(order.unit!.id!))!.name);
        expect(order.items!.length).toBeGreaterThan(0);
        for (const item of order.items!) {
          expect(item.product?.supplier?.id).toBe(s.id);
          expect(item.product?.name).toBe((await repo.products.fetchById(item.product!.id!))!.name);
        }
      }
    }
  });

  it("the orders' conditions filter a supplier's orders (the collection carries a PurchaseOrderCriteria, and its ordering)", async () => {
    const { repo } = await openRepo();
    const mixed = await supplierWithMixedOrders(repo);
    const [only] = await repo.suppliers.fetch(
      new SupplierCriteria()
        .supplierId()
        .eq(mixed.id!)
        .withProjection({
          id: PV.i64,
          orders: PV.singletonList(
            { id: PV.i64, status: 'draft', createdAt: PV.str },
            new PurchaseOrderCriteria().status().ne('received').withOrderBy(PurchaseOrderOrderBy.MOST_RECENT_FIRST),
          ),
        }),
      0,
      1,
    );
    expect(only!.orders!.length).toBeGreaterThan(0);
    expect(only!.orders!.every((o) => o.status !== 'received')).toBe(true);
    const expected = await fetchAll(
      repo.purchaseOrders,
      new PurchaseOrderCriteria().supplierId().eq(mixed.id!).status().ne('received').withOrderBy(PurchaseOrderOrderBy.MOST_RECENT_FIRST),
    );
    expect(only!.orders!.map((o) => o.id)).toEqual(expected.map((o) => o.id));
  });

  it('derived fields: the product count and the open order count agree with the criteria', async () => {
    const { repo } = await openRepo();
    const suppliers = await repo.suppliers.fetch(new SupplierCriteria().withProjection({ id: PV.i64, productCount: PV.i32, openOrderCount: PV.i32 }), 0, 30);
    for (const s of suppliers) {
      expect(s.productCount).toBe(await repo.products.count(new ProductCriteria().supplierId().eq(s.id!)));
      expect(s.openOrderCount).toBe(await repo.purchaseOrders.count(new PurchaseOrderCriteria().supplierId().eq(s.id!).status().ne('received')));
    }
  });

  it('criteria: by CNPJ and name; any of; unknown ordering refused', async () => {
    const { repo } = await openRepo();
    const [a, b] = await repo.suppliers.fetch(new SupplierCriteria().withProjection({ id: PV.i64, name: PV.str, cnpj: PV.str }), 0, 2);
    expect((await fetchAll(repo.suppliers, new SupplierCriteria().cnpj().eq(a!.cnpj!))).map((s) => s.id)).toEqual([a!.id]);
    expect((await fetchAll(repo.suppliers, new SupplierCriteria().name().eq(b!.name!))).map((s) => s.id)).toContain(b!.id);
    const either = new SupplierCriteria().withAnyOf(new SupplierCriteria().supplierId().eq(a!.id!), new SupplierCriteria().cnpj().eq(b!.cnpj!));
    expect(await repo.suppliers.count(either)).toBe(2);
    await expect(repo.suppliers.fetch(new SupplierCriteria().withOrderBy('nope'), 0, 1)).rejects.toThrow(InvalidRequestException);
  });

  it('insert with the contacts in cascade; update writes only the projected fields that changed', async () => {
    const { repo } = await openRepo();
    const contacts = PV.singletonList({ name: PV.str, phone: PV.str, email: PV.str });
    const created: Supplier = {
      name: 'Conformance Supplier',
      cnpj: '11444777000161',
      contacts: [
        { name: 'Ana', phone: '1133334444', email: 'ana@example.com' },
        { name: 'Bia', phone: '', email: '' },
      ],
      leadDays: 5,
    };
    await repo.transactions.required(() => repo.suppliers.insert(created));
    expect(created.id).toBeGreaterThan(80);
    const read = () => repo.suppliers.fetchById(created.id!, { ...SupplierRepository.newProjection(), contacts });
    const stored = (await read())!;
    expect(stored.contacts).toEqual(created.contacts);
    // projection with the name only: the contacts of the new bean are not written
    const renamed = { ...stored, name: 'Renamed', contacts: [{ name: 'Lost', phone: '', email: '' }] };
    expect(await repo.transactions.required(() => repo.suppliers.update(renamed, stored, { name: PV.str }))).toBe(true);
    expect((await read())!).toMatchObject({ name: 'Renamed', contacts: stored.contacts });
    // nothing changed: nothing written
    const again = (await read())!;
    expect(await repo.transactions.required(() => repo.suppliers.update({ ...again }, again, { name: PV.str, contacts }))).toBe(false);
    // the contacts projected and changed: rewritten
    await repo.transactions.required(() =>
      repo.suppliers.update({ ...again, contacts: [{ name: 'Caio', phone: '21955556666', email: 'c@x.com' }] }, again, { contacts }),
    );
    expect((await read())!.contacts).toEqual([{ name: 'Caio', phone: '21955556666', email: 'c@x.com' }]);
    // the derived fields are not written
    expect(await repo.transactions.required(() => repo.suppliers.update({ ...again, productCount: 9 }, again, { productCount: PV.i32 }))).toBe(false);
    // a rolled back insert leaves nothing behind
    const lost: Supplier = { ...created, id: undefined };
    await expect(
      repo.transactions.required(async () => {
        await repo.suppliers.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.suppliers.fetchById(lost.id!)).toBeNull();
  });

  it('delete: refused without a criterion; with one, takes the contacts along', async () => {
    const { repo } = await openRepo();
    await expect(repo.suppliers.delete(new SupplierCriteria())).rejects.toThrow(InvalidRequestException);
    const created: Supplier = { name: 'To delete', cnpj: '11444777000161', contacts: [{ name: 'Ana', phone: '', email: '' }], leadDays: 1 };
    await repo.transactions.required(() => repo.suppliers.insert(created));
    expect(await repo.transactions.required(() => repo.suppliers.delete(new SupplierCriteria().supplierId().eq(created.id!)))).toBe(1);
    expect(await repo.suppliers.fetchById(created.id!)).toBeNull();
    // the same key again: no contact of the deleted supplier is left behind
    const reborn: Supplier = { id: created.id, name: 'Reborn', cnpj: '11444777000161', contacts: [], leadDays: 1 };
    await repo.transactions.required(() => repo.suppliers.insert(reborn));
    expect((await repo.suppliers.fetchById(created.id!, { id: PV.i64, contacts: PV.singletonList({ name: PV.str }) }))!.contacts).toEqual([]);
  });

  it("projection check: the orders (products) of a supplier do not bring the supplier's orders (products) again", async () => {
    const { repo } = await openRepo();
    const orders: Supplier = { id: PV.i64, orders: PV.singletonList({ id: PV.i64, supplier: { id: PV.i64, orders: PV.singletonList({ id: PV.i64 }) } }) };
    await expect(repo.suppliers.fetch(new SupplierCriteria().withProjection(orders), 0, 1)).rejects.toThrow(InvalidRequestException);
    const products: Supplier = { id: PV.i64, products: PV.singletonList({ id: PV.i64, supplier: { id: PV.i64, products: PV.singletonList({ id: PV.i64 }) } }) };
    await expect(repo.suppliers.fetch(new SupplierCriteria().withProjection(products), 0, 1)).rejects.toThrow(InvalidRequestException);
  });
});

describe('PurchaseOrderRepository', () => {
  it('newProjection: the scalar fields and the keys of the relations; fetchById with a projection', async () => {
    const { repo } = await openRepo();
    const order = (await repo.purchaseOrders.fetchById(1))!;
    expect(Object.keys(order).sort()).toEqual(Object.keys(PurchaseOrderRepository.newProjection()).sort());
    expect(order.supplier).toEqual({ id: expect.any(Number) });
    expect(order.unit).toEqual({ id: expect.any(Number) });
    expect(order.createdAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
    expect(await repo.purchaseOrders.fetchById(999_999)).toBeNull();
  });

  it('relations: the supplier (with its contacts), the unit, the items with the product and the way back to the order', async () => {
    const { repo } = await openRepo();
    const [order] = await repo.purchaseOrders.fetch(
      new PurchaseOrderCriteria().withProjection({
        id: PV.i64,
        supplier: { id: PV.i64, name: PV.str, contacts: PV.singletonList({ name: PV.str }) },
        unit: { id: PV.i64, name: PV.str },
        items: PV.singletonList({ product: { id: PV.i64, sku: PV.str }, order: { id: PV.i64, status: 'draft' } }),
      }),
      0,
      1,
    );
    const supplier = (await repo.suppliers.fetchById(order!.supplier!.id!, { id: PV.i64, name: PV.str, contacts: PV.singletonList({ name: PV.str }) }))!;
    expect(order!.supplier).toEqual(supplier);
    expect(order!.unit!.name).toBe((await repo.units.fetchById(order!.unit!.id!))!.name);
    const status = (await repo.purchaseOrders.fetchById(order!.id!))!.status;
    for (const item of order!.items!) {
      expect(item.order).toEqual({ id: order!.id, status });
      expect(item.product!.sku).toBe((await repo.products.fetchById(item.product!.id!))!.sku);
    }
  });

  it('ordering (most recent first, then the key), paging and the RowCap', async () => {
    const { repo } = await openRepo();
    const criteria = () => new PurchaseOrderCriteria().withOrderBy(PurchaseOrderOrderBy.MOST_RECENT_FIRST).withProjection({ id: PV.i64, createdAt: PV.str });
    const all = await fetchAll(repo.purchaseOrders, criteria());
    expect(all.length).toBe(await repo.purchaseOrders.count(new PurchaseOrderCriteria()));
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1]!, all[i]!];
      expect(a.createdAt! > b.createdAt! || (a.createdAt === b.createdAt && a.id! < b.id!)).toBe(true);
    }
    expect((await repo.purchaseOrders.fetch(criteria(), 100, 30)).map((o) => o.id)).toEqual(all.slice(100, 130).map((o) => o.id));
    const page = await repo.purchaseOrders.fetchPage(criteria(), 2, 25);
    expect(page.items.map((o) => o.id)).toEqual(all.slice(50, 75).map((o) => o.id));
    await expect(repo.purchaseOrders.fetch(criteria(), 0, RowCap.MAX_ROWS + 1)).rejects.toThrow(InvalidRequestException);
    await expect(repo.purchaseOrders.fetch(new PurchaseOrderCriteria().withOrderBy('nope'), 0, 1)).rejects.toThrow(InvalidRequestException);
  });

  it('criteria: supplier, unit, status and date', async () => {
    const { repo } = await openRepo();
    const orders = await fetchAll(repo.purchaseOrders, new PurchaseOrderCriteria());
    const recent = orders.filter((o) => o.createdAt! >= `${TODAY.slice(0, 7)}-01T00:00`);
    expect(await repo.purchaseOrders.count(new PurchaseOrderCriteria().createdAt().ge(`${TODAY.slice(0, 7)}-01T00:00`))).toBe(recent.length);
    const first = orders[0]!;
    const same = orders.filter((o) => o.supplier!.id === first.supplier!.id && o.unit!.id === first.unit!.id && o.status === first.status);
    const criteria = new PurchaseOrderCriteria().supplierId().eq(first.supplier!.id!).unitId().eq(first.unit!.id!).status().eq(first.status!);
    expect((await fetchAll(repo.purchaseOrders, criteria)).map((o) => o.id)).toEqual(same.map((o) => o.id));
  });

  it('insert with the items in cascade; update writes only the projected fields that changed; rollback', async () => {
    const { repo } = await openRepo();
    const [p1, p2] = await productsOf(repo, 3);
    const items = PV.singletonList({ product: { id: PV.i64 }, quantity: PV.i32, cost: PV.i32 });
    const created: PurchaseOrder = {
      supplier: { id: 3 },
      unit: { id: 1 },
      status: 'draft',
      items: [
        { product: { id: p1 }, quantity: 5, cost: 100 },
        { product: { id: p2 }, quantity: 2, cost: 77 },
      ],
      createdAt: `${TODAY}T11:30`,
    };
    await repo.transactions.required(() => repo.purchaseOrders.insert(created));
    const read = () => repo.purchaseOrders.fetchById(created.id!, { ...PurchaseOrderRepository.newProjection(), items });
    const stored = (await read())!;
    expect(stored).toEqual({ ...created, id: created.id });
    // the status only: the items of the new bean are not written
    const sent = { ...stored, status: 'sent' as const, items: [] };
    expect(await repo.transactions.required(() => repo.purchaseOrders.update(sent, stored, { id: PV.i64, status: 'draft' }))).toBe(true);
    expect((await read())!).toMatchObject({ status: 'sent', items: stored.items });
    // nothing changed: nothing written
    const again = (await read())!;
    expect(await repo.transactions.required(() => repo.purchaseOrders.update({ ...again }, again, { status: 'draft', items }))).toBe(false);
    // the items projected and changed: rewritten (the cost of one item)
    const changed = { ...again, items: [{ ...again.items![0]!, cost: 999 }] };
    await repo.transactions.required(() => repo.purchaseOrders.update(changed, again, { items }));
    expect((await read())!.items).toEqual([{ product: { id: p1 }, quantity: 5, cost: 999 }]);
    // a rolled back insert leaves nothing behind
    const lost: PurchaseOrder = { ...created, id: undefined };
    await expect(
      repo.transactions.required(async () => {
        await repo.purchaseOrders.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.purchaseOrders.fetchById(lost.id!)).toBeNull();
  });

  it('an item whose product is gone keeps the key (no foreign key)', async () => {
    const { repo } = await openRepo();
    const order: PurchaseOrder = {
      supplier: { id: 3 },
      unit: { id: 1 },
      status: 'draft',
      items: [{ product: { id: 999_999 }, quantity: 1, cost: 1 }],
      createdAt: `${TODAY}T11:30`,
    };
    await repo.transactions.required(() => repo.purchaseOrders.insert(order));
    const read = (await repo.purchaseOrders.fetchById(order.id!, { id: PV.i64, items: PV.singletonList({ product: { id: PV.i64, name: PV.str } }) }))!;
    expect(read.items![0]!.product?.id ?? 999_999).toBe(999_999);
    expect(read.items![0]!.product?.name).toBeUndefined();
  });

  it('delete: refused without a criterion; with one, takes the items along', async () => {
    const { repo } = await openRepo();
    await expect(repo.purchaseOrders.delete(new PurchaseOrderCriteria())).rejects.toThrow(InvalidRequestException);
    const [p1] = await productsOf(repo, 3);
    const order: PurchaseOrder = {
      supplier: { id: 3 },
      unit: { id: 1 },
      status: 'draft',
      items: [{ product: { id: p1 }, quantity: 1, cost: 1 }],
      createdAt: `${TODAY}T11:30`,
    };
    await repo.transactions.required(() => repo.purchaseOrders.insert(order));
    expect(await repo.transactions.required(() => repo.purchaseOrders.delete(new PurchaseOrderCriteria().orderId().eq(order.id!)))).toBe(1);
    expect(await repo.purchaseOrders.fetchById(order.id!)).toBeNull();
    // the same key again: no item of the deleted order is left behind
    await repo.transactions.required(() => repo.purchaseOrders.insert({ ...order, items: [] }));
    expect((await repo.purchaseOrders.fetchById(order.id!, { id: PV.i64, items: PV.singletonList({ quantity: PV.i32 }) }))!.items).toEqual([]);
  });

  it("projection check: the supplier of an order does not bring the supplier's orders", async () => {
    const { repo } = await openRepo();
    const loop: PurchaseOrder = { id: PV.i64, supplier: { id: PV.i64, orders: PV.singletonList({ id: PV.i64 }) } };
    await expect(repo.purchaseOrders.fetch(new PurchaseOrderCriteria().withProjection(loop), 0, 1)).rejects.toThrow(InvalidRequestException);
  });
});
