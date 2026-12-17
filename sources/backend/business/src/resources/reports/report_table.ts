/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The reports of `GET /reports/:name`, by name: chart-ready aggregates, computed on the server. The sums over the
 * large tables (sales and their items and payments, visits and their services) come from the analytics
 * (`PetshopRepo.analytics`: `saleTotalsByDay`, `salePaymentTotals`, `saleProductTotals`, `saleCategoryTotals`,
 * `topProductsByCategory`; `visitCountsByDay`, `visitServiceLines`, `visitedPetsByBreed` — over the index when the
 * search side holds the facts, SQL otherwise) and the stock's (`StockLevelRepository.totalsByProduct`); the small
 * lookups (units, services, names, the category tree) are projections.
 */
import { ReportErrors } from 'petshop-shared-api';
import { PAYMENT_METHODS, type PaymentMethod, type ReportTree } from 'petshop-shared-api';
import { CustomerCriteria, fetchAll, fetchOne, ProductCriteria, SpeciesCriteria, StockLevelCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { SERVICE_CATEGORIES, serviceCategories } from 'petshop-backend-domain';
import { dayNumber, isoOfDay } from 'petshop-backend-domain/util/dates';
import { memo, productNames, serviceList, unitsById, userName } from '../shared-data';
import { ProjectionValues } from 'wdc-persistence-domain';
import { readCategoryTree } from '../shared-data/category_rows';
import { categoryTree, inScopeOrder, paidSales, productSums, prune, scopeOf, scopeVisits, type ReportContext } from './report_mapping';

const PV = ProjectionValues.INSTANCE;

/** The top categories `top-products` shows, by revenue. */
const TOP_CATEGORIES = 8;
/** The products `top-products` shows within each category, by revenue. */
const TOP_PRODUCTS = 5;

export const REPORTS: Record<string, (ctx: ReportContext) => Promise<unknown>> = {
  async 'sales-by-unit'(ctx) {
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
  },
  async 'sales-by-method'(ctx) {
    const totals = new Map<PaymentMethod, number>(PAYMENT_METHODS.map((m) => [m, 0]));
    for (const p of await ctx.repo.analytics.salePaymentTotals(paidSales(await scopeOf(ctx)))) totals.set(p.method, totals.get(p.method)! + p.amount);
    return {
      columns: [
        { key: 'label', label: ctx.i18n.field('method') },
        { key: 'value', label: ctx.i18n.field('amount') },
      ],
      rows: [...totals].map(([method, value]) => ({ method, label: ctx.i18n.t(`reports.methods.${method}`), value })),
    };
  },
  async 'sales-by-seller'(ctx) {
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
  },
  async states(ctx) {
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
  },
  async catalog(ctx) {
    const scope = await scopeOf(ctx);
    const byProduct = new Map<number, number>();
    for (const [id, sums] of await productSums(ctx, scope, paidSales(scope))) byProduct.set(id, sums.revenue);
    // the catalog's names and categories, read whole once per request (≈2 000 of 2 243 products are sold: an IN of
    // the keys sold costs the same)
    const products = await memo(ctx.repo, 'reports:productCategories', async () => {
      // prettier-ignore
      const all = await fetchAll(ctx.repo.products, new ProductCriteria()
        .withProjection({ id: PV.i64, name: PV.str, category: { id: PV.i64 } }));
      return new Map(all.map((p) => [p.id!, { name: p.name ?? '', categoryId: p.category?.id }]));
    });
    const byCategory = new Map<number, { id: number; value: number }[]>();
    for (const [id, value] of byProduct) {
      const p = products.get(id);
      if (p?.categoryId != null) byCategory.set(p.categoryId, [...(byCategory.get(p.categoryId) ?? []), { id, value }]);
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
  async 'top-products'(ctx) {
    const scope = await scopeOf(ctx);
    // the top categories by revenue (with their distinct customers), and the first products of each by revenue: a
    // top-N within each category, one aggregate
    const categories = (await ctx.repo.analytics.saleCategoryTotals(paidSales(scope))).slice(0, TOP_CATEGORIES);
    const products = await ctx.repo.analytics.topProductsByCategory(paidSales(scope), TOP_PRODUCTS);
    const tree = await readCategoryTree(ctx.repo);
    const names = await productNames(
      ctx.repo,
      products.map((p) => p.productId),
    );
    const children = categories.map((c) => ({
      id: `c${c.categoryId}`,
      name: ctx.i18n.t('reports.topCategory', { name: tree.get(c.categoryId)?.name ?? '', customers: c.customers }),
      value: c.revenue,
      children: products
        .filter((p) => p.categoryId === c.categoryId)
        .map((p) => ({ id: `p${p.productId}`, name: names.get(p.productId) ?? '', value: p.revenue })),
    }));
    return { tree: { id: 'root', name: ctx.i18n.t('reports.topProducts'), value: children.reduce((sum, c) => sum + c.value, 0), children } };
  },
  async referrals(ctx) {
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
  },
  async 'stock-value'(ctx) {
    const scope = await scopeOf(ctx);
    const values = new Map<number, number>();
    // prettier-ignore
    const costs = await fetchAll(ctx.repo.products, new ProductCriteria()
      .withProjection({ id: PV.i64, category: { id: PV.i64 }, cost: PV.i32 }));
    const products = new Map(costs.map((p) => [p.id!, { categoryId: p.category?.id as number, cost: p.cost ?? 0 }]));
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
  },
  async 'pets-by-species'(ctx) {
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
  },
  async 'visits-by-weekday'(ctx) {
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
  },
  async 'bought-together'(ctx) {
    const scope = await scopeOf(ctx, '90d');
    let productId = ctx.params.product;
    if (productId === undefined) {
      // the product on most item lines (ties: the first to appear)
      const counts = await productSums(ctx, scope, paidSales(scope));
      productId = [...counts].sort((a, b) => b[1].lines - a[1].lines)[0]?.[0];
    }
    // prettier-ignore
    const found = productId === undefined ? null : await ctx.repo.products.fetchById(productId, { id: PV.i64, name: PV.str });
    const center = found && { id: found.id!, name: found.name ?? '' };
    if (!center) throw fail(ReportErrors.ProductNotFound, 'notFound.product');
    // the item lines of the other products in the sales that have the center product
    const together = new Map<number, number>();
    for (const [id, sums] of await productSums(ctx, scope, paidSales(scope).productId().eq(center.id))) if (id !== center.id) together.set(id, sums.lines);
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
  },
};
