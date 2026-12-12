/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of `SaleRepository` and `CashRegisterRepository` (on each SQL database): projections at several depths, the
 * relations (unit, seller, customer, cash register; the register's sales), the sales' conditions reused in a register's
 * collection, the criteria over the child lists, the orderings, paging, insert/update with projection and the items,
 * payments and movements in cascade (the movements' translations kept), rollback, delete guards, the projection check.
 */
import { describe, expect, it } from 'vitest';
import {
  CashRegister,
  CashRegisterCriteria,
  CashRegisterOrderBy,
  CashRegisterRepository,
  fetchAll,
  Sale,
  SaleCriteria,
  SaleOrderBy,
  SaleRepository,
} from 'petshop-backend-domain';
import { InvalidRequestException, RowCap } from 'wdc-persistence-domain';
import { TODAY } from '../support/backends';
import { openRepo, PV } from './support';

type Repo = Awaited<ReturnType<typeof openRepo>>['repo'];

const items = () => PV.singletonList({ position: PV.i32, kind: 'product' as const, refId: PV.i64, quantity: PV.i32, price: PV.i32, discount: PV.i32 });
const payments = () => PV.singletonList({ position: PV.i32, method: 'cash' as const, amount: PV.i32, installments: PV.i32 });
const movements = () => PV.singletonList({ position: PV.i32, kind: 'withdrawal' as const, amount: PV.i32, at: PV.str, note: PV.str });

/** A paid sale of the seed with a product among its items (with the items and the payments). */
async function paidSaleWithProduct(repo: Repo): Promise<Sale> {
  const sales = await repo.sales.fetch(
    new SaleCriteria().status().eq('paid').at().ge('2026-11-01').withProjection({ id: PV.i64, items: items(), payments: payments() }),
    0,
    50,
  );
  return sales.find((s) => s.items!.some((i) => i.kind === 'product'))!;
}

/** An open cash register for a new day (no sales), with two movements. */
async function newRegister(repo: Repo, note = 'Troco'): Promise<CashRegister> {
  const register: CashRegister = {
    unit: { id: 3 },
    date: '2027-01-15',
    opening: 10_000,
    movements: [
      { kind: 'top_up', amount: 5_000, at: '2027-01-15T09:00', note },
      { kind: 'withdrawal', amount: 2_000, at: '2027-01-15T12:00', note: 'Cofre' },
    ],
  };
  await repo.transactions.required(() => repo.cashRegisters.insert(register));
  return register;
}

describe('SaleRepository', () => {
  it('newProjection: the scalar fields and the keys of the relations; fetchById with it and with a projection', async () => {
    const { repo } = await openRepo();
    const sale = (await repo.sales.fetchById(1))!;
    expect(Object.keys(sale).sort()).toEqual(Object.keys(SaleRepository.newProjection()).sort());
    expect(sale.unit).toEqual({ id: expect.any(Number) });
    expect(sale.seller).toEqual({ id: expect.any(Number) });
    expect(await repo.sales.fetchById(1, { id: PV.i64, total: PV.i32 })).toEqual({ id: 1, total: sale.total });
    expect(await repo.sales.fetchById(999_999)).toBeNull();
    // an anonymous sale: the customer's key is absent
    const [anonymous] = await repo.sales.fetch(new SaleCriteria().customerId().isNull(), 0, 1);
    expect(anonymous!.customer?.id).toBeUndefined();
  });

  it('projections at several depths: unit, seller, customer and its unit, cash register, items, payments and the item count', async () => {
    const { repo } = await openRepo();
    const deep: Sale = {
      id: PV.i64,
      unit: { id: PV.i64, name: PV.str },
      seller: { id: PV.i64, name: PV.str },
      customer: { id: PV.i64, name: PV.str, unit: { id: PV.i64, name: PV.str } },
      cashRegister: { id: PV.i64, date: PV.str, unit: { id: PV.i64 } },
      items: items(),
      payments: payments(),
      total: PV.i32,
      at: PV.str,
      itemCount: PV.i32,
    };
    const sales = await repo.sales.fetch(new SaleCriteria().status().eq('paid').customerId().isNotNull().withProjection(deep), 0, 40);
    expect(sales).toHaveLength(40);
    for (const s of sales) {
      expect(s.unit?.name).toBe((await repo.units.fetchById(s.unit!.id!))!.name);
      expect(s.customer?.name).toBe((await repo.customers.fetchById(s.customer!.id!, { id: PV.i64, name: PV.str }))!.name);
      expect(s.customer?.unit?.name).toBeTruthy();
      expect(s.seller?.name).toBeTruthy();
      expect(s.cashRegister?.date).toBe(s.at!.slice(0, 10));
      expect(s.cashRegister?.unit?.id).toBe(s.unit?.id);
      expect(s.items!.map((i) => i.position)).toEqual(s.items!.map((_, i) => i + 1));
      expect(s.itemCount).toBe(s.items!.reduce((sum, i) => sum + i.quantity!, 0));
      expect(s.total).toBe(s.items!.reduce((sum, i) => sum + i.price! * i.quantity! - i.discount!, 0));
      expect(s.payments!.reduce((sum, p) => sum + p.amount!, 0)).toBe(s.total);
    }
  });

  it('criteria over the child lists: an item of the product, a payment of the method', async () => {
    const { repo } = await openRepo();
    const sale = await paidSaleWithProduct(repo);
    const full = sale;
    const product = full.items!.find((i) => i.kind === 'product')!.refId!;
    const withProduct = await fetchAll(repo.sales, new SaleCriteria().productId().eq(product).withProjection({ id: PV.i64, items: items() }));
    expect(withProduct.map((s) => s.id)).toContain(sale.id);
    expect(withProduct.every((s) => s.items!.some((i) => i.kind === 'product' && i.refId === product))).toBe(true);
    expect(await repo.sales.count(new SaleCriteria().productId().eq(product))).toBe(withProduct.length);
    const method = full.payments![0]!.method!;
    const unit = new SaleCriteria().unitId().eq(1).at().ge('2026-11-01');
    const all = await fetchAll(repo.sales, unit.withProjection({ id: PV.i64, payments: payments() }));
    const byMethod = await fetchAll(
      repo.sales,
      new SaleCriteria().unitId().eq(1).at().ge('2026-11-01').paymentMethod().eq(method).withProjection({ id: PV.i64 }),
    );
    expect(byMethod.map((s) => s.id)).toEqual(all.filter((s) => s.payments!.some((p) => p.method === method)).map((s) => s.id));
  });

  it("the items' product or service by kind (no foreign key: the relation follows the item's kind)", async () => {
    const { as } = await openRepo();
    const repo = as('en-US');
    const named = PV.singletonList({
      kind: 'product' as const,
      refId: PV.i64,
      product: { id: PV.i64, name: PV.str },
      service: { id: PV.i64, name: PV.str },
    });
    const sales = await repo.sales.fetch(new SaleCriteria().status().eq('paid').withProjection({ id: PV.i64, items: named }), 0, 200);
    const all = sales.flatMap((s) => s.items!);
    expect(all.some((i) => i.kind === 'product')).toBe(true);
    expect(all.some((i) => i.kind === 'service')).toBe(true);
    for (const item of all) {
      if (item.kind === 'product') {
        expect(item.service).toBeUndefined();
        expect(item.product!.id).toBe(item.refId);
        expect(item.product!.name).toBe((await repo.products.fetchById(item.refId!, { id: PV.i64, name: PV.str }))!.name);
      } else {
        expect(item.product).toBeUndefined();
        expect(item.service!.id).toBe(item.refId);
        expect(item.service!.name).toBe((await repo.services.fetchById(item.refId!, { id: PV.i64, name: PV.str }))!.name);
      }
    }
  });

  it('ordering (most recent first, then the key), paging and the RowCap', async () => {
    const { repo } = await openRepo();
    const criteria = () => new SaleCriteria().unitId().eq(2).withOrderBy(SaleOrderBy.MOST_RECENT_FIRST).withProjection({ id: PV.i64, at: PV.str });
    const all = await fetchAll(repo.sales, criteria());
    expect(all.length).toBe(await repo.sales.count(new SaleCriteria().unitId().eq(2)));
    expect(all.length).toBeGreaterThan(RowCap.MAX_ROWS);
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1]!, all[i]!];
      expect(a.at! > b.at! || (a.at === b.at && a.id! < b.id!)).toBe(true);
    }
    expect((await repo.sales.fetch(criteria(), 1500, 30)).map((s) => s.id)).toEqual(all.slice(1500, 1530).map((s) => s.id));
    const page = await repo.sales.fetchPage(criteria(), 2, 25);
    expect(page.items.map((s) => s.id)).toEqual(all.slice(50, 75).map((s) => s.id));
    await expect(repo.sales.fetch(criteria())).rejects.toThrow(InvalidRequestException);
    await expect(repo.sales.fetch(criteria().withOrderBy('total:desc'), 0, 10)).rejects.toThrow(InvalidRequestException);
  });

  it('insert with the items and payments in cascade; update writes only the projected fields that changed', async () => {
    const { repo } = await openRepo();
    const created: Sale = {
      unit: { id: 1 },
      seller: { id: 1 },
      customer: { id: 5 },
      status: 'draft',
      items: [
        { kind: 'product', refId: 10, quantity: 2, price: 1500, discount: 0 },
        { kind: 'service', refId: 3, quantity: 1, price: 8000, discount: 500 },
      ],
      payments: [],
      total: 10_500,
      at: `${TODAY}T11:30`,
    };
    await repo.transactions.required(() => repo.sales.insert(created));
    expect(created.id).toBeGreaterThan(20_000);
    const read = () => repo.sales.fetchById(created.id!, { ...SaleRepository.newProjection(), items: items(), payments: payments(), itemCount: PV.i32 });
    const stored = (await read())!;
    expect(stored.items!.map((i) => [i.position, i.kind, i.refId, i.quantity])).toEqual([
      [1, 'product', 10, 2],
      [2, 'service', 3, 1],
    ]);
    expect(stored).toMatchObject({ itemCount: 3, customer: { id: 5 }, payments: [] });
    expect(stored.cashRegister).toBeUndefined();
    // projection with the status only: the items of the new bean are not written
    const cancelled = { ...stored, status: 'cancelled' as const, items: [] };
    expect(await repo.transactions.required(() => repo.sales.update(cancelled, stored, { status: 'draft' }))).toBe(true);
    expect((await read())!).toMatchObject({ status: 'cancelled', itemCount: 3 });
    // nothing changed: nothing written
    const again = (await read())!;
    expect(await repo.transactions.required(() => repo.sales.update({ ...again }, again, { status: 'draft', items: items() }))).toBe(false);
    // the lists projected and changed: rewritten; the customer cleared
    const paid: Sale = {
      id: again.id,
      items: [{ kind: 'product', refId: 11, quantity: 4, price: 100, discount: 0 }],
      payments: [{ method: 'pix', amount: 400, installments: 1 }],
      customer: {},
    };
    await repo.transactions.required(() => repo.sales.update(paid, again, { items: items(), payments: payments(), customer: { id: PV.i64 } }));
    const rewritten = (await read())!;
    expect(rewritten.items!.map((i) => [i.position, i.refId, i.quantity])).toEqual([[1, 11, 4]]);
    expect(rewritten.payments).toEqual([{ position: 1, method: 'pix', amount: 400, installments: 1 }]);
    expect(rewritten.customer?.id).toBeUndefined();
    expect(rewritten.itemCount).toBe(4);
    // a rolled back insert leaves nothing behind
    const lost: Sale = { ...created, id: undefined };
    await expect(
      repo.transactions.required(async () => {
        await repo.sales.insert(lost);
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await repo.sales.fetchById(lost.id!)).toBeNull();
    expect(await repo.sales.count(new SaleCriteria().saleId().eq(lost.id!).productId().eq(10))).toBe(0);
  });

  it('delete: refused without a criterion; with one, takes the items and payments along', async () => {
    const { repo } = await openRepo();
    await expect(repo.sales.delete(new SaleCriteria())).rejects.toThrow(InvalidRequestException);
    const created: Sale = {
      unit: { id: 1 },
      seller: { id: 1 },
      status: 'draft',
      items: [{ kind: 'product', refId: 10, quantity: 1, price: 100, discount: 0 }],
      payments: [{ method: 'cash', amount: 100, installments: 1 }],
      total: 100,
      at: `${TODAY}T11:30`,
    };
    await repo.transactions.required(() => repo.sales.insert(created));
    expect(await repo.transactions.required(() => repo.sales.delete(new SaleCriteria().saleId().eq(created.id!)))).toBe(1);
    expect(await repo.sales.fetchById(created.id!)).toBeNull();
    // the child rows went too: a new sale with the same key would not see them
    const reused: Sale = { ...created, items: [], payments: [] };
    await repo.transactions.required(() => repo.sales.insert(reused));
    expect((await repo.sales.fetchById(created.id!, { id: PV.i64, items: items(), payments: payments(), itemCount: PV.i32 }))!).toMatchObject({
      items: [],
      payments: [],
      itemCount: 0,
    });
  });
});

describe('CashRegisterRepository', () => {
  it('newProjection: the scalar fields and the key of the unit; open registers without closing', async () => {
    const { repo } = await openRepo();
    const register = (await repo.cashRegisters.fetchById(1))!;
    expect(Object.keys(register).sort()).toEqual(Object.keys(CashRegisterRepository.newProjection()).sort());
    expect(register.unit).toEqual({ id: expect.any(Number) });
    expect(await repo.cashRegisters.fetchById(999_999)).toBeNull();
    const open = await fetchAll(repo.cashRegisters, new CashRegisterCriteria().open().eq(true));
    expect(open.every((r) => r.closing === undefined && r.difference === undefined)).toBe(true);
    const closed = await repo.cashRegisters.count(new CashRegisterCriteria().open().eq(false));
    expect(open.length + closed).toBe(await repo.cashRegisters.count(new CashRegisterCriteria()));
    expect(closed).toBeGreaterThan(0);
  });

  it("the register's sales, filtered by the sales' conditions; the unit and the movements", async () => {
    const { repo } = await openRepo();
    const [sale] = await repo.sales.fetch(
      new SaleCriteria()
        .status()
        .eq('paid')
        .cashId()
        .isNotNull()
        .withProjection({ id: PV.i64, cashRegister: { id: PV.i64 } }),
      0,
      1,
    );
    const id = sale!.cashRegister!.id!;
    const paid = new SaleCriteria().status().eq('paid');
    const register = (await repo.cashRegisters.fetchById(id, {
      id: PV.i64,
      unit: { id: PV.i64, name: PV.str },
      movements: movements(),
      sales: PV.singletonList({ id: PV.i64, status: 'draft', cashRegister: { id: PV.i64 }, payments: payments() }, paid),
    }))!;
    expect(register.unit?.name).toBe((await repo.units.fetchById(register.unit!.id!))!.name);
    expect(register.movements!.map((m) => m.position)).toEqual(register.movements!.map((_, i) => i + 1));
    const expected = await fetchAll(repo.sales, new SaleCriteria().cashId().eq(id).status().eq('paid').withProjection({ id: PV.i64 }));
    expect(register.sales!.map((s) => s.id)).toEqual(expected.map((s) => s.id));
    expect(register.sales!.every((s) => s.status === 'paid' && s.cashRegister?.id === id)).toBe(true);
    // the collection's criteria with a criterion over the child lists
    const pix = (await repo.cashRegisters.fetchById(id, {
      id: PV.i64,
      sales: PV.singletonList({ id: PV.i64, payments: payments() }, new SaleCriteria().paymentMethod().eq('pix')),
    }))!;
    expect(pix.sales!.every((s) => s.payments!.some((p) => p.method === 'pix'))).toBe(true);
    expect(pix.sales!.length).toBe(await repo.sales.count(new SaleCriteria().cashId().eq(id).paymentMethod().eq('pix')));
  });

  it('ordering (most recent day first, then the key) and paging', async () => {
    const { repo } = await openRepo();
    const criteria = () => new CashRegisterCriteria().withOrderBy(CashRegisterOrderBy.MOST_RECENT_FIRST).withProjection({ id: PV.i64, date: PV.str });
    const all = await fetchAll(repo.cashRegisters, criteria());
    expect(all.length).toBe(await repo.cashRegisters.count(new CashRegisterCriteria()));
    for (let i = 1; i < all.length; i++) {
      const [a, b] = [all[i - 1]!, all[i]!];
      expect(a.date! > b.date! || (a.date === b.date && a.id! < b.id!)).toBe(true);
    }
    expect((await repo.cashRegisters.fetch(criteria(), 100, 20)).map((r) => r.id)).toEqual(all.slice(100, 120).map((r) => r.id));
  });

  it('insert with the movements in cascade; update diffs them, keeping the notes in the other languages', async () => {
    const { repo, as } = await openRepo('pt-BR');
    const register = await newRegister(repo, 'Troco');
    const read = (r = repo) => r.cashRegisters.fetchById(register.id!, { ...CashRegisterRepository.newProjection(), movements: movements() });
    const stored = (await read())!;
    expect(stored.closing).toBeUndefined();
    expect(stored.movements!.map((m) => [m.position, m.kind, m.amount, m.note])).toEqual([
      [1, 'top_up', 5_000, 'Troco'],
      [2, 'withdrawal', 2_000, 'Cofre'],
    ]);
    // translated in English: written to the default column of the first movement
    const english = as('en-US');
    const inEnglish = (await read(english))!;
    const translated = inEnglish.movements!.map((m, i) => (i === 0 ? { ...m, note: 'Change' } : m));
    await english.transactions.required(() => english.cashRegisters.update({ id: register.id, movements: translated }, inEnglish, { movements: movements() }));
    expect((await read(english))!.movements![0]!.note).toBe('Change');
    // a movement added in Portuguese: the other movements' English notes are kept
    const before = (await read())!;
    expect(before.movements![0]!.note).toBe('Troco');
    const added = [...before.movements!, { kind: 'withdrawal' as const, amount: 1_000, at: '2027-01-15T15:00', note: 'Sangria' }];
    await repo.transactions.required(() => repo.cashRegisters.update({ id: register.id, movements: added }, before, { movements: movements() }));
    expect((await read())!.movements!.map((m) => m.note)).toEqual(['Troco', 'Cofre', 'Sangria']);
    expect((await read(english))!.movements!.map((m) => m.note)).toEqual(['Change', 'Cofre', 'Sangria']);
    // closing: only the projected fields
    const open = (await read())!;
    expect(
      await repo.transactions.required(() =>
        repo.cashRegisters.update({ ...open, closing: 12_000, difference: 0, opening: 1 }, open, { closing: PV.i32, difference: PV.i32 }),
      ),
    ).toBe(true);
    expect((await read())!).toMatchObject({ opening: 10_000, closing: 12_000, difference: 0 });
    expect(await repo.cashRegisters.count(new CashRegisterCriteria().cashId().eq(register.id!).open().eq(true))).toBe(0);
    // fewer movements: the positions beyond the list go
    const closed = (await read())!;
    await repo.transactions.required(() =>
      repo.cashRegisters.update({ id: register.id, movements: closed.movements!.slice(0, 1) }, closed, { movements: movements() }),
    );
    expect((await read())!.movements!.map((m) => m.note)).toEqual(['Troco']);
  });

  it('delete: refused without a criterion and for a register with sales; otherwise, takes the movements along', async () => {
    const { repo } = await openRepo();
    await expect(repo.cashRegisters.delete(new CashRegisterCriteria())).rejects.toThrow(InvalidRequestException);
    const [sale] = await repo.sales.fetch(
      new SaleCriteria()
        .cashId()
        .isNotNull()
        .withProjection({ id: PV.i64, cashRegister: { id: PV.i64 } }),
      0,
      1,
    );
    await expect(repo.transactions.required(() => repo.cashRegisters.delete(new CashRegisterCriteria().cashId().eq(sale!.cashRegister!.id!)))).rejects.toThrow(
      InvalidRequestException,
    );
    const register = await newRegister(repo);
    expect(await repo.transactions.required(() => repo.cashRegisters.delete(new CashRegisterCriteria().cashId().eq(register.id!)))).toBe(1);
    expect(await repo.cashRegisters.fetchById(register.id!)).toBeNull();
    const reused = await newRegister(repo);
    expect(reused.id).not.toBe(register.id);
  });

  it("projection check: the sales of a register do not bring the register's sales again", async () => {
    const { repo } = await openRepo();
    const loop: CashRegister = { id: PV.i64, sales: PV.singletonList({ id: PV.i64, cashRegister: { id: PV.i64, sales: PV.singletonList({ id: PV.i64 }) } }) };
    await expect(repo.cashRegisters.fetch(new CashRegisterCriteria().withProjection(loop), 0, 1)).rejects.toThrow(InvalidRequestException);
  });
});
