/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The reports of the customers, the pets and their visits (`GET /reports/:name`, `report_table.ts`): the referrals'
 * network, the revenue of the done services, the visited pets by species and breed, the visits per week and service
 * category, and a pet's weight. The sums come from the analytics (`visitServiceLines`, `visitedPetsByBreed`,
 * `visitCountsByDay`).
 */
import { ReportErrors, type ReportTree } from 'petshop-shared-api';
import { CustomerCriteria, fetchAll, SERVICE_CATEGORIES, serviceCategories, SpeciesCriteria } from 'petshop-backend-domain';
import { dayNumber, isoOfDay } from 'petshop-backend-domain/util/dates';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { serviceList } from '../shared-data';
import { inScopeOrder, prune, scopeOf, scopeVisits, type ReportContext } from './report_mapping';

const PV = ProjectionValues.INSTANCE;

/** `referrals`: who referred whom, among the scope's customers. */
export async function referrals(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  // prettier-ignore
  const customers = await fetchAll(ctx.repo.customers, new CustomerCriteria()
    .unitId().in(scope.units)
    .referredBy().isNotNull()
    .withProjection({ id: PV.i64, referredBy: { id: PV.i64 } }));
  const links = customers.map((c) => ({ source: c.referredBy!.id!, target: c.id! }));
  const ids = new Set(links.flatMap((l) => [l.source, l.target]));
  // prettier-ignore
  const named = await fetchAll(ctx.repo.customers, new CustomerCriteria()
    .customerId().in([...ids])
    .withProjection({ id: PV.i64, name: PV.str, unit: { id: PV.i64 } }));
  const byId = new Map(named.map((c) => [c.id!, c]));
  const nodes = [...ids].map((id) => {
    const c = byId.get(id)!;
    return { id, name: c.name ?? '', unitId: c.unit?.id ?? 0, referrals: links.filter((l) => l.source === id).length };
  });
  return { nodes, links };
}

/** `service-revenue`: the revenue of the done visits' services, per category, service and pet size. */
export async function serviceRevenue(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  const services = await serviceList(ctx.repo);
  const serviceById = new Map(services.map((s) => [s.id, s]));
  // the done visits' service lines per service and pet size (one aggregate), in the order of first appearance
  const done = scopeVisits(scope).status().in(['picked_up', 'ready']);
  const byService = new Map<number, Map<string, number>>();
  for (const line of inScopeOrder(scope, await ctx.repo.analytics.visitServiceLines(done))) {
    const s = serviceById.get(line.serviceId);
    if (!s) continue;
    const sizes = byService.get(line.serviceId) ?? new Map<string, number>();
    sizes.set(line.size, (sizes.get(line.size) ?? 0) + line.lines * s.prices[line.size]);
    byService.set(line.serviceId, sizes);
  }
  const tree: ReportTree = {
    id: 'root',
    name: ctx.i18n.t('reports.services'),
    value: 0,
    children: serviceCategories(ctx.i18n.locale).map((cat) => ({
      id: cat.id,
      name: cat.name,
      value: 0,
      children: services
        .filter((s) => s.category === cat.id)
        .map((s) => ({
          id: `s${s.id}`,
          name: s.name,
          value: 0,
          children: [...(byService.get(s.id) ?? [])].map(([size, value]) => ({ id: `s${s.id}-${size}`, name: ctx.i18n.t('reports.size', { size }), value })),
        })),
    })),
  };
  return { tree: prune(tree) };
}

/** `pets-by-species`: the different pets of the visits (not cancelled), per species and breed. */
export async function petsBySpecies(ctx: ReportContext) {
  const scope = await scopeOf(ctx);
  // the different pets of the visits (not cancelled), per breed: one aggregate
  const visited = await ctx.repo.analytics.visitedPetsByBreed(scopeVisits(scope).status().ne('cancelled'));
  const counts = new Map(visited.map((b) => [b.breedId, b.pets]));
  // the species with their breeds: one query (the breeds are a collection of the species' projection)
  // prettier-ignore
  const withBreeds = await fetchAll(ctx.repo.species, new SpeciesCriteria()
    .withProjection({
      id:     PV.str,
      name:   PV.str,
      breeds: PV.singletonList({ id: PV.i64, name: PV.str }),
    }));
  const children = withBreeds.map((sp) => ({
    id: sp.id!,
    name: sp.name ?? '',
    value: 0,
    children: (sp.breeds ?? []).map((b) => ({
      id: `r${b.id}`,
      name: b.name ?? '',
      value: counts.get(b.id!) ?? 0,
    })),
  }));
  return { tree: prune({ id: 'root', name: ctx.i18n.t('reports.pets'), value: 0, children }) };
}

/** `visits-by-weekday`: the visits (not cancelled) per week and category of their first service. */
export async function visitsByWeek(ctx: ReportContext) {
  const scope = await scopeOf(ctx, '90d');
  const categories = new Map((await serviceList(ctx.repo)).map((s) => [s.id, s.category]));
  const weeks = new Map<string, Record<string, number | string>>();
  // the visits (not cancelled) per day and first service: one aggregate
  for (const t of await ctx.repo.analytics.visitCountsByDay(scopeVisits(scope).status().ne('cancelled'))) {
    const day = dayNumber(t.day);
    const monday = isoOfDay(day - ((day + 3) % 7));
    const row = weeks.get(monday) ?? { week: monday, ...Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.id, 0])) };
    const category = (t.firstServiceId === null ? undefined : categories.get(t.firstServiceId)) ?? 'bath';
    row[category] = (row[category] as number) + t.count;
    weeks.set(monday, row);
  }
  return {
    columns: [{ key: 'week', label: ctx.i18n.field('week') }, ...serviceCategories(ctx.i18n.locale).map((c) => ({ key: c.id, label: c.name }))],
    rows: [...weeks.values()].sort((a, b) => String(a['week']).localeCompare(String(b['week']))),
  };
}

/** `weight`: a pet's weighings, in kilograms. */
export async function petWeight(ctx: ReportContext) {
  // prettier-ignore
  const pet = await ctx.repo.pets.fetchById(ctx.params.pet ?? 0, { id: PV.i64, weights: PV.singletonList({ date: PV.str, grams: PV.i32 }) });

  if (!pet) throw fail(ReportErrors.PetNotFound, 'notFound.pet');
  return {
    columns: [
      { key: 'date', label: ctx.i18n.field('date') },
      { key: 'kg', label: ctx.i18n.field('weightKg') },
    ],
    rows: (pet.weights ?? []).map((w) => ({ date: w.date!, kg: w.grams! / 1000 })),
  };
}
