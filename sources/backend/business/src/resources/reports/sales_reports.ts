/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The reports of the sales (`GET /reports/:name`, `report_table.ts`): the revenue by unit and day, by payment method, by
 * seller, and the customers and revenue by state. The sums come from the analytics (`saleTotalsByDay`,
 * `salePaymentTotals`).
 */
import { PAYMENT_METHODS, type PaymentMethod } from 'petshop-shared-api';
import { CustomerCriteria, fetchOne } from 'petshop-backend-domain';
import { dayNumber, isoOfDay } from 'petshop-backend-domain/util/dates';
import { ProjectionValues } from 'wdc-persistence-domain';
import { unitsById, userName } from '../shared-data';
import { paidSales, scopeOf, type ReportContext } from './report_mapping';

const PV = ProjectionValues.INSTANCE;

/** `sales-by-unit`: the paid revenue per day, a column per unit of the scope. */
export async function salesByUnit(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  const allUnits = await unitsById(ctx.repo);
  const units = scope.units.map((id) => allUnits.get(id)!);
  const byDay = new Map<string, Record<string, number | string>>();
  for (let d = dayNumber(scope.from); d <= dayNumber(scope.to); d++)
    byDay.set(isoOfDay(d), { date: isoOfDay(d), ...Object.fromEntries(units.map((u) => [`u${u.id}`, 0])) });
  for (const t of await ctx.repo.analytics.saleTotalsByDay(paidSales(scope))) {
    const row = byDay.get(t.day)!;
    row[`u${t.unitId}`] = (row[`u${t.unitId}`] as number) + t.total;
  }
  return { columns: [{ key: 'date', label: ctx.i18n.field('day') }, ...units.map((u) => ({ key: `u${u.id}`, label: u.name }))], rows: [...byDay.values()] };
}

/** `sales-by-method`: the paid revenue per payment method. */
export async function salesByMethod(ctx: ReportContext) {
  const totals = new Map<PaymentMethod, number>(PAYMENT_METHODS.map((m) => [m, 0]));
  for (const p of await ctx.repo.analytics.salePaymentTotals(paidSales(await scopeOf(ctx)))) totals.set(p.method, totals.get(p.method)! + p.amount);
  return {
    columns: [
      { key: 'label', label: ctx.i18n.field('method') },
      { key: 'value', label: ctx.i18n.field('amount') },
    ],
    rows: [...totals].map(([method, value]) => ({ method, label: ctx.i18n.t(`reports.methods.${method}`), value })),
  };
}

/** `sales-by-seller`: the paid revenue and the sales per seller, the largest first. */
export async function salesBySeller(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  // per seller, the sums and where its first sale is (the scope's unit order, then the sale's key): the order in
  // which the rows meet ties when sorted by value
  const totals = new Map<number, { value: number; count: number }>();
  const first = new Map<number, [number, number]>();
  for (const t of await ctx.repo.analytics.saleTotalsByDay(paidSales(scope))) {
    const sum = totals.get(t.sellerId) ?? { value: 0, count: 0 };
    sum.value += t.total;
    sum.count += t.count;
    totals.set(t.sellerId, sum);
    const at: [number, number] = [scope.units.indexOf(t.unitId), t.firstSaleId];
    const seen = first.get(t.sellerId);
    if (!seen || at[0] < seen[0] || (at[0] === seen[0] && at[1] < seen[1])) first.set(t.sellerId, at);
  }
  const sellers = [...totals].sort(([a], [b]) => first.get(a)![0] - first.get(b)![0] || first.get(a)![1] - first.get(b)![1]);
  const rows = await Promise.all(sellers.map(async ([id, t]) => ({ sellerId: id, seller: await userName(ctx.repo, id), ...t })));
  return {
    columns: [
      { key: 'seller', label: ctx.i18n.field('seller') },
      { key: 'value', label: ctx.i18n.field('amount') },
      { key: 'count', label: ctx.i18n.field('sales') },
    ],
    rows: rows.sort((a, b) => b.value - a.value),
  };
}

/** `states`: the customers and the paid revenue per state of the units. */
export async function salesByState(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  const byState = new Map<string, { customers: number; revenue: number }>();
  const states = new Map<number, string>();
  for (const u of (await unitsById(ctx.repo)).values()) states.set(u.id, u.state);
  const stateOf = (unitId: number) => states.get(unitId)!;
  // the customers counted per unit; the states in the order of their first customer (by key)
  const perUnit = await Promise.all(
    scope.units.map(async (unitId) => {
      // prettier-ignore
      const [count, first] = await Promise.all([
        ctx.repo.customers.count(new CustomerCriteria()
          .unitId().eq(unitId)),
        fetchOne(ctx.repo.customers, new CustomerCriteria()
          .unitId().eq(unitId)
          .withProjection({ id: PV.i64 })),
      ]);
      return { unitId, count, firstId: first?.id ?? 0 };
    }),
  );
  for (const { unitId, count } of perUnit.filter((u) => u.count > 0).sort((a, b) => a.firstId - b.firstId)) {
    const row = byState.get(stateOf(unitId)) ?? { customers: 0, revenue: 0 };
    row.customers += count;
    byState.set(stateOf(unitId), row);
  }
  for (const t of await ctx.repo.analytics.saleTotalsByDay(paidSales(scope))) byState.get(stateOf(t.unitId))!.revenue += t.total;
  return {
    columns: [
      { key: 'state', label: ctx.i18n.field('state') },
      { key: 'customers', label: ctx.i18n.field('customers') },
      { key: 'revenue', label: ctx.i18n.field('revenue') },
    ],
    rows: [...byState].map(([state, r]) => ({ id: `BR-${state}`, state, ...r })),
  };
}
