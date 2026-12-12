/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Conformance of the repositories' aggregates (on each SQL database): `SaleRepository.totalsByDay`, `paymentTotals`,
 * `productTotals` and `VisitRepository.countsByDay`, `serviceLines`, `visitedPetsByBreed`. Each one against the same
 * sums made here over the beans (`fetchAll` with a projection), with its order; criteria that match nothing; a write
 * seen by the next aggregate.
 */
import { describe, expect, it } from 'vitest';
import {
  fetchAll,
  SaleCriteria,
  VisitCriteria,
  type SaleDayTotals,
  type SalePaymentTotals,
  type SaleProductTotals,
  type VisitDayCounts,
  type VisitedBreed,
  type VisitServiceLines,
} from 'petshop-backend-domain';
import { openRepo, PV } from './support';

/** The paid sales of units 1 and 2 in the month before the anchor. */
const paidSales = () => new SaleCriteria().unitId().in([1, 2]).status().eq('paid').at().ge('2026-11-04').at().lt('2026-12-05');
/** The visits of unit 1 (not cancelled) in the month before the anchor. */
const visits = () => new VisitCriteria().unitId().in([1]).status().ne('cancelled').start().ge('2026-11-04').start().lt('2026-12-05');

/** Compares as SQL orders (ascending, `null` last). */
function byKeys<T>(keys: (row: T) => (number | string | null)[]) {
  return (a: T, b: T) => {
    const x = keys(a);
    const y = keys(b);
    for (let i = 0; i < x.length; i++) {
      if (x[i] === y[i]) continue;
      if (x[i] === null) return 1;
      if (y[i] === null) return -1;
      return x[i]! < y[i]! ? -1 : 1;
    }
    return 0;
  };
}

describe('SaleRepository aggregates', () => {
  it('totalsByDay: count, Σ total and the first sale per day, unit and seller; ordered by day, unit, seller', async () => {
    const { repo } = await openRepo();
    const sales = await fetchAll(
      repo.sales,
      paidSales().withProjection({ id: PV.i64, unit: { id: PV.i64 }, seller: { id: PV.i64 }, total: PV.i32, at: PV.str }),
    );
    const expected = new Map<string, SaleDayTotals>();
    for (const s of sales) {
      const day = s.at!.slice(0, 10);
      const sellerId = s.seller?.id ?? 0;
      const key = `${day}|${s.unit!.id}|${sellerId}`;
      const group = expected.get(key) ?? { day, unitId: s.unit!.id!, sellerId, count: 0, total: 0, firstSaleId: s.id! };
      group.count++;
      group.total += s.total!;
      group.firstSaleId = Math.min(group.firstSaleId, s.id!);
      expected.set(key, group);
    }
    const totals = await repo.sales.totalsByDay(paidSales());
    expect(totals.length).toBeGreaterThan(50);
    expect(totals).toEqual([...expected.values()].sort(byKeys((t) => [t.day, t.unitId, t.sellerId])));
    expect(await repo.sales.totalsByDay(new SaleCriteria().saleId().eq(-1))).toEqual([]);
  });

  it('paymentTotals: Σ amount per method, ordered by method', async () => {
    const { repo } = await openRepo();
    const sales = await fetchAll(
      repo.sales,
      paidSales().withProjection({ id: PV.i64, payments: PV.singletonList({ method: 'cash' as const, amount: PV.i32 }) }),
    );
    const expected = new Map<string, SalePaymentTotals>();
    for (const p of sales.flatMap((s) => s.payments!)) {
      const sum = expected.get(p.method!) ?? { method: p.method!, amount: 0 };
      sum.amount += p.amount!;
      expected.set(p.method!, sum);
    }
    const totals = await repo.sales.paymentTotals(paidSales());
    expect(totals.length).toBeGreaterThan(1);
    expect(totals).toEqual([...expected.values()].sort(byKeys((t) => [t.method])));
    expect(await repo.sales.paymentTotals(new SaleCriteria().saleId().eq(-1))).toEqual([]);
  });

  it('productTotals: lines, Σ quantity and revenue per unit and product, ordered by unit and first appearance', async () => {
    const { repo } = await openRepo();
    const items = PV.singletonList({ position: PV.i32, kind: 'product' as const, refId: PV.i64, quantity: PV.i32, price: PV.i32, discount: PV.i32 });
    const sales = await fetchAll(repo.sales, paidSales().withProjection({ id: PV.i64, unit: { id: PV.i64 }, items }));
    const expected = new Map<string, SaleProductTotals>();
    // the sales in key order and the items in position order: the first meeting is the first line
    for (const s of sales) {
      for (const i of s.items!) {
        if (i.kind !== 'product') continue;
        const key = `${s.unit!.id}|${i.refId}`;
        const sum = expected.get(key) ?? {
          unitId: s.unit!.id!,
          productId: i.refId!,
          lines: 0,
          quantity: 0,
          revenue: 0,
          firstSaleId: s.id!,
          firstPosition: i.position!,
        };
        sum.lines++;
        sum.quantity += i.quantity!;
        sum.revenue += i.price! * i.quantity! - i.discount!;
        expected.set(key, sum);
      }
    }
    const totals = await repo.sales.productTotals(paidSales());
    expect(totals.length).toBeGreaterThan(100);
    expect(totals).toEqual([...expected.values()].sort(byKeys((t) => [t.unitId, t.firstSaleId, t.firstPosition])));
    // the sales with an item of one product: that product and the ones bought with it
    const productId = totals[0]!.productId;
    const withIt = await repo.sales.productTotals(paidSales().productId().eq(productId));
    expect(withIt.some((t) => t.productId === productId)).toBe(true);
    expect(withIt.every((t) => totals.some((all) => all.unitId === t.unitId && all.productId === t.productId && all.lines >= t.lines))).toBe(true);
    expect(await repo.sales.productTotals(new SaleCriteria().saleId().eq(-1))).toEqual([]);
  });

  it('a sale written in the transaction is in the next aggregates', async () => {
    const { repo } = await openRepo();
    const ofDay = (rows: SaleDayTotals[]) => rows.find((t) => t.day === '2026-12-04' && t.unitId === 1 && t.sellerId === 1);
    const pixOf = (rows: SalePaymentTotals[]) => rows.find((t) => t.method === 'pix')?.amount ?? 0;
    const lineOf = (rows: SaleProductTotals[]) => rows.find((t) => t.unitId === 1 && t.productId === 7);
    const [day, pix, line] = [
      ofDay(await repo.sales.totalsByDay(paidSales())),
      pixOf(await repo.sales.paymentTotals(paidSales())),
      lineOf(await repo.sales.productTotals(paidSales())),
    ];
    await repo.transactions.required(() =>
      repo.sales.insert({
        unit: { id: 1 },
        seller: { id: 1 },
        status: 'paid',
        total: 1_234,
        at: '2026-12-04T10:00',
        items: [{ kind: 'product', refId: 7, quantity: 2, price: 700, discount: 166 }],
        payments: [{ method: 'pix', amount: 1_234, installments: 1 }],
      }),
    );
    expect(ofDay(await repo.sales.totalsByDay(paidSales()))).toMatchObject({ count: (day?.count ?? 0) + 1, total: (day?.total ?? 0) + 1_234 });
    expect(pixOf(await repo.sales.paymentTotals(paidSales()))).toBe(pix + 1_234);
    expect(lineOf(await repo.sales.productTotals(paidSales()))).toMatchObject({
      lines: (line?.lines ?? 0) + 1,
      quantity: (line?.quantity ?? 0) + 2,
      revenue: (line?.revenue ?? 0) + 1_234,
    });
  });
});

describe('VisitRepository aggregates', () => {
  const lines = () => PV.singletonList({ position: PV.i32, service: { id: PV.i64 } });

  it('countsByDay: the visits per day and first service, ordered by day and service', async () => {
    const { repo } = await openRepo();
    const all = await fetchAll(repo.visits, visits().withProjection({ id: PV.i64, start: PV.str, services: lines() }));
    const expected = new Map<string, VisitDayCounts>();
    for (const v of all) {
      const day = v.start!.slice(0, 10);
      const first = [...v.services!].sort((a, b) => a.position! - b.position!)[0];
      const firstServiceId = first?.service?.id ?? null;
      const key = `${day}|${firstServiceId}`;
      const group = expected.get(key) ?? { day, firstServiceId, count: 0 };
      group.count++;
      expected.set(key, group);
    }
    const counts = await repo.visits.countsByDay(visits());
    expect(counts.length).toBeGreaterThan(20);
    expect(counts).toEqual([...expected.values()].sort(byKeys((c) => [c.day, c.firstServiceId])));
    expect(await repo.visits.countsByDay(new VisitCriteria().visitId().eq(-1))).toEqual([]);
  });

  it("serviceLines: the lines per unit, service and the pet's size, ordered by unit and first appearance", async () => {
    const { repo } = await openRepo();
    const criteria = () => new VisitCriteria().unitId().in([1, 3]).status().in(['picked_up', 'ready']).start().ge('2026-11-04').start().lt('2026-12-05');
    const all = await fetchAll(repo.visits, criteria().withProjection({ id: PV.i64, unit: { id: PV.i64 }, pet: { id: PV.i64, size: 'M' }, services: lines() }));
    const expected = new Map<string, VisitServiceLines>();
    for (const v of all) {
      if (!v.pet?.size) continue;
      for (const line of v.services!) {
        if (line.service?.id == null) continue;
        const key = `${v.unit!.id}|${line.service.id}|${v.pet.size}`;
        const group = expected.get(key) ?? {
          unitId: v.unit!.id!,
          serviceId: line.service.id,
          size: v.pet.size,
          lines: 0,
          firstVisitId: v.id!,
          firstPosition: line.position!,
        };
        group.lines++;
        expected.set(key, group);
      }
    }
    const result = await repo.visits.serviceLines(criteria());
    expect(result.length).toBeGreaterThan(10);
    expect(result).toEqual([...expected.values()].sort(byKeys((g) => [g.unitId, g.firstVisitId, g.firstPosition])));
    expect(await repo.visits.serviceLines(new VisitCriteria().visitId().eq(-1))).toEqual([]);
  });

  it('visitedPetsByBreed: the different pets per breed, ordered by breed', async () => {
    const { repo } = await openRepo();
    const all = await fetchAll(repo.visits, visits().withProjection({ id: PV.i64, pet: { id: PV.i64, breed: { id: PV.i64 } } }));
    const pets = new Map<number, Set<number>>();
    for (const v of all) {
      const breedId = v.pet?.breed?.id;
      if (breedId == null) continue;
      pets.set(breedId, (pets.get(breedId) ?? new Set()).add(v.pet!.id!));
    }
    const expected: VisitedBreed[] = [...pets].map(([breedId, seen]) => ({ breedId, pets: seen.size })).sort((a, b) => a.breedId - b.breedId);
    const result = await repo.visits.visitedPetsByBreed(visits());
    expect(result.length).toBeGreaterThan(5);
    expect(result).toEqual(expected);
    // a pet with many visits counts once
    expect(result.reduce((s, b) => s + b.pets, 0)).toBeLessThan(all.length);
    expect(await repo.visits.visitedPetsByBreed(new VisitCriteria().visitId().eq(-1))).toEqual([]);
  });
});
