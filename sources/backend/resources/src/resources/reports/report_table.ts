/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Os relatórios de `GET /relatorios/:nome`, por nome: agregados prontos para gráfico, calculados no servidor.
 */
import { ReportErrors } from 'petshop-shared-api';
import { PAYMENT_METHODS, type PaymentMethod, type ReportTree } from 'petshop-shared-api';
import { BreedCriteria, CustomerCriteria, PetCriteria, ProductCriteria, ServiceCriteria, StockLevelCriteria, UnitCriteria } from 'petshop-backend-domain';
import { fail } from '../../rest/resource';
import { SERVICE_CATEGORIES, serviceCategories } from 'petshop-backend-domain/seed/schedule';
import { SPECIES } from 'petshop-backend-domain/seed/taxonomy';
import { dayNumber, isoOfDay } from 'petshop-backend-domain/util/dates';
import { userName } from '../shared-data';
import { categoryTree, paidSales, prune, scopeOf, visitsIn, type ReportContext } from './report_mapping';
import { queryId } from '../../rest/params';

export const REPORTS: Record<string, (ctx: ReportContext) => Promise<unknown>> = {
  async 'vendas-por-unidade'(ctx) {
    const scope = await scopeOf(ctx);
    const units = await Promise.all(scope.units.map(async (id) => (await ctx.data.units.fetchById(id))!));
    const byDay = new Map<string, Record<string, number | string>>();
    for (let d = dayNumber(scope.from); d <= dayNumber(scope.to); d++)
      byDay.set(isoOfDay(d), { date: isoOfDay(d), ...Object.fromEntries(units.map((u) => [`u${u.id}`, 0])) });
    for (const s of await paidSales(ctx, scope)) {
      const row = byDay.get(s.at.slice(0, 10))!;
      row[`u${s.unitId}`] = (row[`u${s.unitId}`] as number) + s.total;
    }
    return { columns: [{ key: 'date', label: ctx.i18n.field('Dia') }, ...units.map((u) => ({ key: `u${u.id}`, label: u.name }))], rows: [...byDay.values()] };
  },
  async 'vendas-por-forma'(ctx) {
    const totals = new Map<PaymentMethod, number>(PAYMENT_METHODS.map((m) => [m, 0]));
    for (const s of await paidSales(ctx, await scopeOf(ctx))) for (const p of s.payments) totals.set(p.method, totals.get(p.method)! + p.amount);
    return {
      columns: [
        { key: 'label', label: ctx.i18n.field('Forma') },
        { key: 'value', label: ctx.i18n.field('Valor') },
      ],
      rows: [...totals].map(([method, value]) => ({ method, label: ctx.i18n.t(`reports.methods.${method}`), value })),
    };
  },
  async 'vendas-por-vendedor'(ctx) {
    const totals = new Map<number, { value: number; count: number }>();
    for (const s of await paidSales(ctx, await scopeOf(ctx))) {
      const t = totals.get(s.sellerId) ?? { value: 0, count: 0 };
      t.value += s.total;
      t.count++;
      totals.set(s.sellerId, t);
    }
    const rows = await Promise.all([...totals].map(async ([id, t]) => ({ sellerId: id, seller: await userName(ctx.data, id), ...t })));
    return {
      columns: [
        { key: 'seller', label: ctx.i18n.field('Vendedor') },
        { key: 'value', label: ctx.i18n.field('Valor') },
        { key: 'count', label: ctx.i18n.field('Vendas') },
      ],
      rows: rows.sort((a, b) => b.value - a.value),
    };
  },
  async estados(ctx) {
    const scope = await scopeOf(ctx);
    const byState = new Map<string, { customers: number; revenue: number }>();
    const states = new Map<number, string>();
    for (const u of await ctx.data.units.list(new UnitCriteria())) states.set(u.id, u.state);
    const stateOf = (unitId: number) => states.get(unitId)!;
    for (const c of await ctx.data.customers.list(new CustomerCriteria().unitId().in(scope.units))) {
      const row = byState.get(stateOf(c.unitId)) ?? { customers: 0, revenue: 0 };
      row.customers++;
      byState.set(stateOf(c.unitId), row);
    }
    for (const s of await paidSales(ctx, scope)) byState.get(stateOf(s.unitId))!.revenue += s.total;
    return {
      columns: [
        { key: 'state', label: ctx.i18n.field('UF') },
        { key: 'customers', label: ctx.i18n.field('Tutores') },
        { key: 'revenue', label: ctx.i18n.field('Faturamento') },
      ],
      rows: [...byState].map(([state, r]) => ({ id: `BR-${state}`, state, ...r })),
    };
  },
  async catalogo(ctx) {
    const scope = await scopeOf(ctx);
    const byProduct = new Map<number, number>();
    for (const s of await paidSales(ctx, scope))
      for (const i of s.items) if (i.kind === 'produto') byProduct.set(i.refId, (byProduct.get(i.refId) ?? 0) + i.price * i.quantity - i.discount);
    const products = new Map((await ctx.data.products.list(new ProductCriteria().productId().in([...byProduct.keys()]))).map((p) => [p.id, p]));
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
  async indicacoes(ctx) {
    const scope = await scopeOf(ctx);
    const customers = await ctx.data.customers.list(new CustomerCriteria().unitId().in(scope.units).referredBy().isNotNull());
    const links = customers.map((c) => ({ source: c.referredBy!, target: c.id }));
    const ids = new Set(links.flatMap((l) => [l.source, l.target]));
    const byId = new Map((await ctx.data.customers.list(new CustomerCriteria().customerId().in([...ids]))).map((c) => [c.id, c]));
    const nodes = [...ids].map((id) => {
      const c = byId.get(id)!;
      return { id, name: c.name, unitId: c.unitId, referrals: links.filter((l) => l.source === id).length };
    });
    return { nodes, links };
  },
  async 'estoque-valor'(ctx) {
    const scope = await scopeOf(ctx);
    const values = new Map<number, number>();
    const products = new Map((await ctx.data.products.list(new ProductCriteria())).map((p) => [p.id, p]));
    for (const u of scope.units) {
      for (const level of await ctx.data.stock.list(new StockLevelCriteria().unitId().eq(u))) {
        const p = products.get(level.productId);
        if (p) values.set(p.categoryId, (values.get(p.categoryId) ?? 0) + Math.max(0, level.quantity) * p.cost);
      }
    }
    return { tree: await categoryTree(ctx, (id) => values.get(id) ?? 0) };
  },
  async 'servicos-receita'(ctx) {
    const scope = await scopeOf(ctx);
    const services = await ctx.data.services.list(new ServiceCriteria());
    const serviceById = new Map(services.map((s) => [s.id, s]));
    const visits = (await visitsIn(ctx, scope)).filter((v) => v.status === 'entregue' || v.status === 'pronto');
    const pets = new Map((await ctx.data.pets.list(new PetCriteria().petId().in([...new Set(visits.map((v) => v.petId))]))).map((p) => [p.id, p]));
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
      id: 'raiz',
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
  async 'pets-especies'(ctx) {
    const scope = await scopeOf(ctx);
    const petIds: number[] = [];
    const seen = new Set<number>();
    for (const v of await visitsIn(ctx, scope)) {
      if (v.status === 'cancelado' || seen.has(v.petId)) continue;
      seen.add(v.petId);
      petIds.push(v.petId);
    }
    const counts = new Map<number | string, number>();
    for (const pet of await ctx.data.pets.list(new PetCriteria().petId().in(petIds)))
      counts.set(pet.breedId ?? `sem-${pet.speciesId}`, (counts.get(pet.breedId ?? `sem-${pet.speciesId}`) ?? 0) + 1);
    const children = await Promise.all(
      SPECIES.map(async (sp) => ({
        id: sp.id,
        name: (await ctx.data.species.fetchById(sp.id))?.name ?? sp.name.en,
        value: 0,
        children: (await ctx.data.breeds.list(new BreedCriteria().speciesId().eq(sp.id))).map((b) => ({
          id: `r${b.id}`,
          name: b.name,
          value: counts.get(b.id) ?? 0,
        })),
      })),
    );
    return { tree: prune({ id: 'raiz', name: ctx.i18n.t('reports.pets'), value: 0, children }) };
  },
  async 'atendimentos-semana'(ctx) {
    const scope = await scopeOf(ctx, '90d');
    const categories = new Map((await ctx.data.services.list(new ServiceCriteria())).map((s) => [s.id, s.category]));
    const weeks = new Map<string, Record<string, number | string>>();
    for (const v of await visitsIn(ctx, scope)) {
      if (v.status === 'cancelado') continue;
      const day = dayNumber(v.start);
      const monday = isoOfDay(day - ((day + 3) % 7));
      const row = weeks.get(monday) ?? { week: monday, ...Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.id, 0])) };
      const category = categories.get(v.serviceIds[0]!) ?? 'banho';
      row[category] = (row[category] as number) + 1;
      weeks.set(monday, row);
    }
    return {
      columns: [{ key: 'week', label: ctx.i18n.field('Semana') }, ...serviceCategories(ctx.i18n.locale).map((c) => ({ key: c.id, label: c.name }))],
      rows: [...weeks.values()].sort((a, b) => String(a['week']).localeCompare(String(b['week']))),
    };
  },
  async 'comprados-juntos'(ctx) {
    const scope = await scopeOf(ctx, '90d');
    const sales = await paidSales(ctx, scope);
    let productId = queryId(ctx.query, 'produto');
    if (productId === undefined) {
      const counts = new Map<number, number>();
      for (const s of sales) for (const i of s.items) if (i.kind === 'produto') counts.set(i.refId, (counts.get(i.refId) ?? 0) + 1);
      productId = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
    }
    const center = productId === undefined ? null : await ctx.data.products.fetchById(productId);
    if (!center) throw fail(ReportErrors.ProductNotFound, 'notFound.product');
    const together = new Map<number, number>();
    for (const s of sales) {
      if (!s.items.some((i) => i.kind === 'produto' && i.refId === center.id)) continue;
      for (const i of s.items) if (i.kind === 'produto' && i.refId !== center.id) together.set(i.refId, (together.get(i.refId) ?? 0) + 1);
    }
    const top = [...together].sort((a, b) => b[1] - a[1]).slice(0, 12);
    const names = new Map((await ctx.data.products.list(new ProductCriteria().productId().in(top.map(([id]) => id)))).map((p) => [p.id, p.name]));
    return {
      nodes: [{ id: center.id, name: center.name, center: true }, ...top.map(([id]) => ({ id, name: names.get(id) ?? '', center: false }))],
      links: top.map(([id, weight]) => ({ source: center.id, target: id, weight })),
    };
  },
  async peso(ctx) {
    const pet = await ctx.data.pets.fetchById(queryId(ctx.query, 'pet') ?? 0);
    if (!pet) throw fail(ReportErrors.PetNotFound, 'notFound.pet');
    return {
      columns: [
        { key: 'date', label: ctx.i18n.field('Data') },
        { key: 'kg', label: ctx.i18n.field('Peso (kg)') },
      ],
      rows: pet.weights.map((w) => ({ date: w.date, kg: w.grams / 1000 })),
    };
  },
};
