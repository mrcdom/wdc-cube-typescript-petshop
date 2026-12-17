/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads of the `reports` subject (dashboard and reports): the request scope (units and period, from the
 * query), the criteria of the scope's paid sales and visits (the reports sum them through the analytics' aggregates:
 * `PetshopRepo.analytics.saleTotalsByDay`..., over the index or SQL), the product totals in the order of first appearance, the visits of a
 * day, and the category tree. The requested unit is checked with the subject's errors (400 nonexistent, 403 another
 * user's).
 */
import { type ReportPeriod, type ReportTree } from 'petshop-shared-api';
import type { User, Visit } from 'petshop-shared-api';
import { fetchAll, SaleCriteria, VisitCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import type { PetshopRepo } from 'petshop-backend-domain';
import type { Translator } from '../../i18n/i18n';
import { addDays } from 'petshop-backend-domain/util/dates';
import { periodStart, SALE_PERIODS } from '../sales/sale_mapping';
import { assertUnit } from '../../rest/params';
import { readCategoryTree } from '../shared-data/category_rows';

/** The parameters of a report (the action's fields: the dashboard has the unit and the period). */
export interface ReportParams {
  readonly unit?: number | undefined;
  readonly period?: ReportPeriod | undefined;
  readonly product?: number | undefined;
  readonly pet?: number | undefined;
}

/** What the subject's reads use: the data, the user, the language and the action's parameters. */
export interface ReportContext {
  repo: PetshopRepo;
  user: User;
  i18n: Translator;
  params: ReportParams;
}

export interface Scope {
  units: number[];
  from: string;
  to: string;
  today: string;
}

export async function scopeOf(ctx: ReportContext, defaultPeriod: (typeof SALE_PERIODS)[number] = '30d'): Promise<Scope> {
  const unitId = ctx.params.unit;
  if (unitId !== undefined) await assertUnit(ctx, unitId);
  const today = ctx.repo.context.now().slice(0, 10);
  const period = ctx.params.period ?? defaultPeriod;
  return { units: unitId === undefined ? ctx.user.unitIds : [unitId], from: periodStart(period, today), to: today, today };
}

/** The paid sales of the scope's units, from `from` (default: the scope's) to the end of the scope's last day. */
export function paidSales(scope: Scope, from = scope.from): SaleCriteria {
  return new SaleCriteria().unitId().in(scope.units).status().eq('paid').at().ge(from).at().lt(addDays(scope.to, 1));
}

/** The visits of the scope's units and period. */
export function scopeVisits(scope: Scope): VisitCriteria {
  return new VisitCriteria().unitId().in(scope.units).start().ge(scope.from).start().lt(addDays(scope.to, 1));
}

/**
 * Rows grouped per unit (an aggregate's, ordered by unit and then by first appearance) put in the scope's unit order,
 * keeping the order within each unit: the order in which a reader of the scope's rows, unit by unit and in key order,
 * would first meet each group.
 */
export function inScopeOrder<R extends { unitId: number }>(scope: Scope, rows: readonly R[]): R[] {
  const index = new Map(scope.units.map((u, i) => [u, i]));
  return [...rows].sort((a, b) => (index.get(a.unitId) ?? Infinity) - (index.get(b.unitId) ?? Infinity));
}

/** A product's sums over the scope's units. */
export interface ProductSums {
  lines: number;
  quantity: number;
  revenue: number;
}

/**
 * The product items of the sales that match, per product, in the order of first appearance (the scope's unit order,
 * then the sale's key and the item's position): one aggregate (`PetshopAnalytics.saleProductTotals`).
 */
export async function productSums(ctx: ReportContext, scope: Scope, criteria: SaleCriteria): Promise<Map<number, ProductSums>> {
  const sums = new Map<number, ProductSums>();
  if (scope.units.length === 0) return sums;
  for (const t of inScopeOrder(scope, await ctx.repo.analytics.saleProductTotals(criteria))) {
    const sum = sums.get(t.productId) ?? { lines: 0, quantity: 0, revenue: 0 };
    sum.lines += t.lines;
    sum.quantity += t.quantity;
    sum.revenue += t.revenue;
    sums.set(t.productId, sum);
  }
  return sums;
}

/** A visit as the reports read it: the fields they aggregate. */
export type ReportVisit = Pick<Visit, 'id' | 'petId' | 'serviceIds' | 'start' | 'end' | 'status'>;

const PV = ProjectionValues.INSTANCE;

/** Visits starting between `from` and the end of `to`, unit by unit. */
export async function visitsBetween(ctx: ReportContext, units: number[], from: string, to?: string): Promise<ReportVisit[]> {
  // the fields of `ReportVisit` (the keys of the pet and of the services)
  // prettier-ignore
  const perUnit = await Promise.all(units.map((u) => fetchAll(ctx.repo.visits, new VisitCriteria()
    .unitId().eq(u)
    .start().ge(from)
    .start().lt(to)
    .withProjection({
      id:       PV.i64,
      pet:      { id: PV.i64 },
      services: PV.singletonList({ service: { id: PV.i64 } }),
      start:    PV.str,
      end:      PV.str,
      status:   'scheduled',
    }))));

  return perUnit.flat().map((v) => ({
    id: v.id!,
    petId: v.pet?.id ?? 0,
    serviceIds: (v.services ?? []).flatMap((s) => (s.service ? [s.service.id!] : [])),
    start: v.start!,
    end: v.end!,
    status: v.status!,
  }));
}

/** Tree with the children sorted by value and the valueless nodes removed. */
export function prune(node: ReportTree): ReportTree {
  if (!node.children) return node;
  const children = node.children
    .map(prune)
    .filter((c) => c.value > 0)
    .sort((a, b) => b.value - a.value);
  return { ...node, children, value: node.value || children.reduce((s, c) => s + c.value, 0) };
}

/** Category tree with the value of each leaf. */
export async function categoryTree(
  ctx: ReportContext,
  leafValue: (categoryId: number) => number,
  leafChildren?: (categoryId: number) => ReportTree[],
): Promise<ReportTree> {
  const categories = [...(await readCategoryTree(ctx.repo))].map(([id, c]) => ({ id, ...c }));
  const build = (parentId: number | null): ReportTree[] =>
    categories
      .filter((c) => c.parentId === parentId)
      .map((c) => {
        const children = build(c.id);
        if (children.length) return { id: `c${c.id}`, name: c.name, value: 0, children };
        const extra = leafChildren?.(c.id);
        return { id: `c${c.id}`, name: c.name, value: extra ? 0 : leafValue(c.id), ...(extra && { children: extra }) };
      });
  return prune({ id: 'root', name: ctx.i18n.t('reports.catalog'), value: 0, children: build(null) });
}
