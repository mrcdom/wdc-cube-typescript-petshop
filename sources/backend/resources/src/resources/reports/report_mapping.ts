/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common reads of the `reports` subject (dashboard and reports): the request scope (units and period, from the
 * query), the scope's paid sales and visits, and the category tree. The requested unit is checked with the subject's
 * errors (400 nonexistent, 403 another user's).
 */
import { ReportErrors, type QueryValue, type ReportTree } from 'petshop-shared-api';
import type { Sale, User, Visit } from 'petshop-shared-api';
import { CategoryCriteria, fetchAll, SaleCriteria, VisitCriteria, type Visit as VisitBean } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import type { PetshopRepo } from 'petshop-backend-domain';
import { badRequest } from '../../http';
import type { Translator } from '../../i18n/i18n';
import { fail } from '../../rest/resource';
import { addDays } from 'petshop-backend-domain/util/dates';
import { periodStart, SALE_PERIODS } from '../sales/sale_mapping';
import { assertUnit, queryChoice, queryId } from '../../rest/params';
import { readCategoryTree } from '../shared-data/category_rows';
import { saleOf, saleRecordProjection } from '../shared-data';

/** What the subject's reads use: the data, the user, the language and the request query (text). */
export interface ReportContext {
  repo: PetshopRepo;
  user: User;
  i18n: Translator;
  query: Record<string, QueryValue>;
}

export interface Scope {
  units: number[];
  from: string;
  to: string;
  today: string;
}

export async function scopeOf(ctx: ReportContext, defaultPeriod: (typeof SALE_PERIODS)[number] = '30d'): Promise<Scope> {
  const unitId = queryId(ctx.query, 'unit');
  if (unitId !== undefined) await assertUnit(ctx, unitId);
  const today = ctx.repo.context.now().slice(0, 10);
  const period = queryChoice(ctx.query, 'period', SALE_PERIODS) ?? defaultPeriod;
  return { units: unitId === undefined ? ctx.user.unitIds : [unitId], from: periodStart(period, today), to: today, today };
}

/** Paid sales of the period, unit by unit (the order is the unit's in the scope, then the table's). */
export async function paidSales(ctx: ReportContext, scope: Scope): Promise<Sale[]> {
  const next = addDays(scope.to, 1);
  const perUnit = await Promise.all(
    scope.units.map((u) =>
      fetchAll(ctx.repo.sales, new SaleCriteria().unitId().eq(u).status().eq('paid').at().ge(scope.from).at().lt(next).withProjection(saleRecordProjection())),
    ),
  );
  return perUnit.flat().map(saleOf);
}

/** A visit as the reports read it: the fields they aggregate. */
export type ReportVisit = Pick<Visit, 'id' | 'petId' | 'serviceIds' | 'start' | 'end' | 'status'>;

const PV = ProjectionValues.INSTANCE;

/** The projection of `ReportVisit` (the keys of the pet and of the services). */
const reportVisitProjection = (): VisitBean => ({
  id: PV.i64,
  pet: { id: PV.i64 },
  services: PV.singletonList({ service: { id: PV.i64 } }),
  start: PV.str,
  end: PV.str,
  status: 'scheduled',
});

/** Visits starting between `from` and the end of `to`, unit by unit. */
export async function visitsBetween(ctx: ReportContext, units: number[], from: string, to?: string): Promise<ReportVisit[]> {
  const perUnit = await Promise.all(
    units.map((u) => {
      const criteria = new VisitCriteria().unitId().eq(u).start().ge(from);
      return fetchAll(ctx.repo.visits, (to === undefined ? criteria : criteria.start().lt(to)).withProjection(reportVisitProjection()));
    }),
  );
  return perUnit.flat().map((v) => ({
    id: v.id!,
    petId: v.pet?.id ?? 0,
    serviceIds: (v.services ?? []).flatMap((s) => (s.service?.id != null ? [s.service.id] : [])),
    start: v.start!,
    end: v.end!,
    status: v.status!,
  }));
}

export function visitsIn(ctx: ReportContext, scope: Scope): Promise<ReportVisit[]> {
  return visitsBetween(ctx, scope.units, scope.from, addDays(scope.to, 1));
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
