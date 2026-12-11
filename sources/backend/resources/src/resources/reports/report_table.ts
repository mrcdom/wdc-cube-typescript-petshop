/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The reports of `GET /reports/:name`, by name: chart-ready aggregates, computed on the server.
 */
import { ReportErrors } from 'petshop-shared-api';
import { PAYMENT_METHODS, type PaymentMethod, type ReportTree } from 'petshop-shared-api';
import { CustomerCriteria, PetCriteria, ProductCriteria, SpeciesCriteria, StockLevelCriteria, fetchAll } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { SERVICE_CATEGORIES, serviceCategories } from 'petshop-backend-domain';
import { dayNumber, isoOfDay } from 'petshop-backend-domain/util/dates';
import { productNames, serviceList, unitsById, userName } from '../shared-data';
import { ProjectionValues } from 'wdc-framework-domain';
import { categoryTree, paidSales, prune, scopeOf, visitsIn, type ReportContext } from './report_mapping';
import { queryId } from '../../rest/params';

const PV = ProjectionValues.INSTANCE;

export const REPORTS: Record<string, (ctx: ReportContext) => Promise<unknown>> = {
  async 'sales-by-unit'(ctx) {
    const scope = await scopeOf(ctx);
    const allUnits = await unitsById(ctx.repo);
    const units = scope.units.map((id) => allUnits.get(id)!);
    const byDay = new Map<string, Record<string, number | string>>();
    for (let d = dayNumber(scope.from); d <= dayNumber(scope.to); d++)
      byDay.set(isoOfDay(d), { date: isoOfDay(d), ...Object.fromEntries(units.map((u) => [`u${u.id}`, 0])) });
    for (const s of await paidSales(ctx, scope)) {
      const row = byDay.get(s.at.slice(0, 10))!;
      row[`u${s.unitId}`] = (row[`u${s.unitId}`] as number) + s.total;
    }
    return { columns: [{ key: 'date', label: ctx.i18n.field('day') }, ...units.map((u) => ({ key: `u${u.id}`, label: u.name }))], rows: [...byDay.values()] };
  },
  async 'sales-by-method'(ctx) {
    const totals = new Map<PaymentMethod, number>(PAYMENT_METHODS.map((m) => [m, 0]));
    for (const s of await paidSales(ctx, await scopeOf(ctx))) for (const p of s.payments) totals.set(p.method, totals.get(p.method)! + p.amount);
    return {
      columns: [
        { key: 'label', label: ctx.i18n.field('method') },
        { key: 'value', label: ctx.i18n.field('amount') },
      ],
      rows: [...totals].map(([method, value]) => ({ method, label: ctx.i18n.t(`reports.methods.${method}`), value })),
    };
  },
  async 'sales-by-seller'(ctx) {
    const totals = new Map<number, { value: number; count: number }>();
    for (const s of await paidSales(ctx, await scopeOf(ctx))) {
      const t = totals.get(s.sellerId) ?? { value: 0, count: 0 };
      t.value += s.total;
      t.count++;
      totals.set(s.sellerId, t);
    }
    const rows = await Promise.all([...totals].map(async ([id, t]) => ({ sellerId: id, seller: await userName(ctx.repo, id), ...t })));
    return {
      columns: [
        { key: 'seller', label: ctx.i18n.field('seller') },
        { key: 'value', label: ctx.i18n.field('amount') },
        { key: 'count', label: ctx.i18n.field('sales') },
      ],
      rows: rows.sort((a, b) => b.value - a.value),
    };
  },
  async states(ctx) {
    const scope = await scopeOf(ctx);
    const byState = new Map<string, { customers: number; revenue: number }>();
    const states = new Map<number, string>();
    for (const u of (await unitsById(ctx.repo)).values()) states.set(u.id, u.state);
    const stateOf = (unitId: number) => states.get(unitId)!;
    const customers = await fetchAll(
      ctx.repo.customers,
      new CustomerCriteria()
        .unitId()
        .in(scope.units)
        .withProjection({ id: PV.i64, unit: { id: PV.i64 } }),
    );
    for (const c of customers) {
      const row = byState.get(stateOf(c.unit!.id!)) ?? { customers: 0, revenue: 0 };
      row.customers++;
      byState.set(stateOf(c.unit!.id!), row);
    }
    for (const s of await paidSales(ctx, scope)) byState.get(stateOf(s.unitId))!.revenue += s.total;
    return {
      columns: [
        { key: 'state', label: ctx.i18n.field('state') },
        { key: 'customers', label: ctx.i18n.field('customers') },
        { key: 'revenue', label: ctx.i18n.field('revenue') },
      ],
      rows: [...byState].map(([state, r]) => ({ id: `BR-${state}`, state, ...r })),
    };
  },
  async catalog(ctx) {
    const scope = await scopeOf(ctx);
    const byProduct = new Map<number, number>();
    for (const s of await paidSales(ctx, scope))
      for (const i of s.items) if (i.kind === 'product') byProduct.set(i.refId, (byProduct.get(i.refId) ?? 0) + i.price * i.quantity - i.discount);
    const sold = new ProductCriteria()
      .productId()
      .in([...byProduct.keys()])
      .withProjection({ id: PV.i64, name: PV.str, category: { id: PV.i64 } });
    const products = new Map((await fetchAll(ctx.repo.products, sold)).map((p) => [p.id!, { name: p.name ?? '', categoryId: p.category!.id! }]));
    const byCategory = new Map<number, { id: number; value: number }[]>();
    for (const [id, value] of byProduct) {
      const p = products.get(id);
      if (p) byCategory.set(p.categoryId, [...(byCategory.get(p.categoryId) ?? []), { id, value }]);
    }
    return {
      tree: await categoryTree(
        ctx,
        () => 0,
        (categoryId) =>
          (byCategory.get(categoryId) ?? [])
            .sort((a, b) => b.value - a.value)
            .slice(0, 8)
            .map((p) => ({ id: `p${p.id}`, name: products.get(p.id)!.name, value: p.value })),
      ),
    };
  },
  async referrals(ctx) {
    const scope = await scopeOf(ctx);
    const referred = new CustomerCriteria().unitId().in(scope.units).referredBy().isNotNull();
    const customers = await fetchAll(ctx.repo.customers, referred.withProjection({ id: PV.i64, referredBy: { id: PV.i64 } }));
    const links = customers.map((c) => ({ source: c.referredBy!.id!, target: c.id! }));
    const ids = new Set(links.flatMap((l) => [l.source, l.target]));
    const named = new CustomerCriteria()
      .customerId()
      .in([...ids])
      .withProjection({ id: PV.i64, name: PV.str, unit: { id: PV.i64 } });
    const byId = new Map((await fetchAll(ctx.repo.customers, named)).map((c) => [c.id!, c]));
    const nodes = [...ids].map((id) => {
      const c = byId.get(id)!;
      return { id, name: c.name ?? '', unitId: c.unit?.id ?? 0, referrals: links.filter((l) => l.source === id).length };
    });
    return { nodes, links };
  },
  async 'stock-value'(ctx) {
    const scope = await scopeOf(ctx);
    const values = new Map<number, number>();
    const costs = new ProductCriteria().withProjection({ id: PV.i64, category: { id: PV.i64 }, cost: PV.i32 });
    const products = new Map((await fetchAll(ctx.repo.products, costs)).map((p) => [p.id!, { categoryId: p.category!.id!, cost: p.cost ?? 0 }]));
    // the stock that holds value, summed per product over the units (Σ max(0, quantity) × cost per category)
    for (const totals of await ctx.repo.stock.totalsByProduct(new StockLevelCriteria().unitId().in(scope.units))) {
      const p = products.get(totals.productId);
      if (p) values.set(p.categoryId, (values.get(p.categoryId) ?? 0) + totals.positive * p.cost);
    }
    return { tree: await categoryTree(ctx, (id) => values.get(id) ?? 0) };
  },
  async 'service-revenue'(ctx) {
    const scope = await scopeOf(ctx);
    const services = await serviceList(ctx.repo);
    const serviceById = new Map(services.map((s) => [s.id, s]));
    const visits = (await visitsIn(ctx, scope)).filter((v) => v.status === 'picked_up' || v.status === 'ready');
    const visited = new PetCriteria()
      .petId()
      .in([...new Set(visits.map((v) => v.petId))])
      .withProjection({ id: PV.i64, size: 'M' });
    const pets = new Map((await fetchAll(ctx.repo.pets, visited)).map((p) => [p.id!, { size: p.size! }]));
    const byService = new Map<number, Map<string, number>>();
    for (const v of visits) {
      const pet = pets.get(v.petId);
      if (!pet) continue;
      for (const id of v.serviceIds) {
        const s = serviceById.get(id);
        if (!s) continue;
        const sizes = byService.get(id) ?? new Map<string, number>();
        sizes.set(pet.size, (sizes.get(pet.size) ?? 0) + s.prices[pet.size]);
        byService.set(id, sizes);
      }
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
  },
  async 'pets-by-species'(ctx) {
    const scope = await scopeOf(ctx);
    const petIds: number[] = [];
    const seen = new Set<number>();
    for (const v of await visitsIn(ctx, scope)) {
      if (v.status === 'cancelled' || seen.has(v.petId)) continue;
      seen.add(v.petId);
      petIds.push(v.petId);
    }
    const counts = new Map<number | string, number>();
    const visited = new PetCriteria()
      .petId()
      .in(petIds)
      .withProjection({ id: PV.i64, species: { id: PV.str }, breed: { id: PV.i64 } });
    for (const pet of await fetchAll(ctx.repo.pets, visited)) {
      const key = pet.breed?.id ?? `none-${pet.species?.id}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    // the species with their breeds: one query (the breeds are a collection of the species' projection)
    const withBreeds = new SpeciesCriteria().withProjection({ id: PV.str, name: PV.str, breeds: PV.singletonList({ id: PV.i64, name: PV.str }) });
    const children = (await fetchAll(ctx.repo.species, withBreeds)).map((sp) => ({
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
  },
  async 'visits-by-weekday'(ctx) {
    const scope = await scopeOf(ctx, '90d');
    const categories = new Map((await serviceList(ctx.repo)).map((s) => [s.id, s.category]));
    const weeks = new Map<string, Record<string, number | string>>();
    for (const v of await visitsIn(ctx, scope)) {
      if (v.status === 'cancelled') continue;
      const day = dayNumber(v.start);
      const monday = isoOfDay(day - ((day + 3) % 7));
      const row = weeks.get(monday) ?? { week: monday, ...Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.id, 0])) };
      const category = categories.get(v.serviceIds[0]!) ?? 'bath';
      row[category] = (row[category] as number) + 1;
      weeks.set(monday, row);
    }
    return {
      columns: [{ key: 'week', label: ctx.i18n.field('week') }, ...serviceCategories(ctx.i18n.locale).map((c) => ({ key: c.id, label: c.name }))],
      rows: [...weeks.values()].sort((a, b) => String(a['week']).localeCompare(String(b['week']))),
    };
  },
  async 'bought-together'(ctx) {
    const scope = await scopeOf(ctx, '90d');
    const sales = await paidSales(ctx, scope);
    let productId = queryId(ctx.query, 'product');
    if (productId === undefined) {
      const counts = new Map<number, number>();
      for (const s of sales) for (const i of s.items) if (i.kind === 'product') counts.set(i.refId, (counts.get(i.refId) ?? 0) + 1);
      productId = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    }
    const found = productId === undefined ? null : await ctx.repo.products.fetchById(productId, { id: PV.i64, name: PV.str });
    const center = found && { id: found.id!, name: found.name ?? '' };
    if (!center) throw fail(ReportErrors.ProductNotFound, 'notFound.product');
    const together = new Map<number, number>();
    for (const s of sales) {
      if (!s.items.some((i) => i.kind === 'product' && i.refId === center.id)) continue;
      for (const i of s.items) if (i.kind === 'product' && i.refId !== center.id) together.set(i.refId, (together.get(i.refId) ?? 0) + 1);
    }
    const top = [...together].sort((a, b) => b[1] - a[1]).slice(0, 12);
    const names = await productNames(
      ctx.repo,
      top.map(([id]) => id),
    );
    return {
      nodes: [{ id: center.id, name: center.name, center: true }, ...top.map(([id]) => ({ id, name: names.get(id) ?? '', center: false }))],
      links: top.map(([id, weight]) => ({ source: center.id, target: id, weight })),
    };
  },
  async weight(ctx) {
    const pet = await ctx.repo.pets.fetchById(queryId(ctx.query, 'pet') ?? 0, { id: PV.i64, weights: PV.singletonList({ date: PV.str, grams: PV.i32 }) });
    if (!pet) throw fail(ReportErrors.PetNotFound, 'notFound.pet');
    return {
      columns: [
        { key: 'date', label: ctx.i18n.field('date') },
        { key: 'kg', label: ctx.i18n.field('weightKg') },
      ],
      rows: (pet.weights ?? []).map((w) => ({ date: w.date!, kg: w.grams! / 1000 })),
    };
  },
};
