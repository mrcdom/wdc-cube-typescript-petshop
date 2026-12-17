/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The analytics over the index (run with Elasticsearch: the facts are only there; with Orama, or with no search side,
 * `PetshopRepo.analytics` is SQL's). The dashboard, every report and the sale export answer, over the index, what they
 * answer over SQL for the same data: two APIs over one database, one with the search side and one without, asked the
 * same requests — several periods, single units and the whole scope. After each kind of write the facts hold (a sale
 * paid and cancelled, a visit done and cancelled, the names they hold renamed: a customer, a seller, a unit; a product
 * moved to another category), the answers still agree.
 */
import {
  CustomerUpdate,
  DEMO_PASSWORD,
  PaymentAuthorize,
  ProductQuery,
  ProductUpdate,
  SaleCreate,
  SaleUpdate,
  SessionCreate,
  TaskGet,
  UnitUpdate,
  UserUpdate,
  type Session,
} from 'petshop-shared-api';
import { createPersistenceApi, type PersistenceBackend } from 'petshop-backend-persistence';
import { CategoryCriteria, categoryRoots, fetchAll, ProductCriteria, SaleCriteria, type PetshopRepo, type Visit } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backendOn, newStore, SEARCH, TODAY } from '../support/backends';
import { Client, testApi } from '../support/helpers';

const PV = ProjectionValues.INSTANCE;

/** Own base: only the actions' requests go to the in-process API over the index. */
const BASE = 'http://analytics.test/api';

/** The scopes asked for: periods of the whole scope and of single units. */
const SCOPES = ['period=today', 'period=7d', 'unit=2&period=30d', 'period=month', 'period=90d', 'unit=1&period=6m', 'unit=3&period=90d'];

/** The reports of the sales and the visits (the rest read other tables, also compared). */
const REPORTS = [
  'sales-by-unit',
  'sales-by-method',
  'sales-by-seller',
  'states',
  'catalog',
  'top-products',
  'stock-value',
  'service-revenue',
  'pets-by-species',
  'visits-by-weekday',
  'bought-together',
  'referrals',
];

/** The exports asked for: no filter (every sale), periods, units, filters, orders and searches. */
const EXPORTS = [
  '',
  'period=30d',
  'period=7d&sort=customerName:asc',
  'period=90d&sort=sellerName:desc,total:asc',
  'unit=1&period=6m&sort=unitName:asc,itemCount:desc',
  'status=cancelled&sort=status:asc',
  'method=pix&period=90d',
  'q=silva&period=90d&sort=customerName:desc',
  'q=12&sort=id:desc',
  'seller=3&period=30d&sort=at:asc',
  'customer=5',
];

afterEach(() => vi.unstubAllGlobals());

/** Two clients over one database — the API with the index, the API over SQL —, the actions' session and a backend. */
async function setUp(): Promise<{ index: Client; sql: Client; session: Session; backend: PersistenceBackend }> {
  const store = newStore();
  const api = testApi(store);
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? api.handle(new Request(url.replace('http://analytics.test', 'http://localhost'), init)) : realFetch(url, init),
  );
  const { session } = await new SessionCreate({ fields: { login: 'ana', password: DEMO_PASSWORD } }).run({ locale: 'pt-BR', baseUrl: BASE });
  const sqlApi = createPersistenceApi({
    database: store.database,
    today: () => TODAY,
    now: () => `${TODAY}T11:30`,
    config: { latencyMin: 0, latencyMax: 0 },
  });
  const index = new Client(api);
  const sql = new Client(sqlApi);
  await index.signIn();
  await sql.signIn();
  const backend = backendOn(store);
  await backend.ready();
  return { index, sql, session: { token: session.token, locale: 'pt-BR', baseUrl: BASE }, backend };
}

/** Follows a task until it finishes. */
async function finished(session: Session, taskId: number): Promise<void> {
  for (;;) {
    const { task } = await new TaskGet({ id: taskId }).run(session);
    if (task.done) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/** The same request over the index and over SQL answers the same. */
async function same(index: Client, sql: Client, path: string, what: string): Promise<void> {
  expect(await index.json('GET', path), `${what}: ${path}`).toEqual(await sql.json('GET', path));
}

/** The dashboard and the reports of the sales and the visits, in some scopes, and some exports. */
async function inStep(index: Client, sql: Client, what: string, scopes = SCOPES, exports = EXPORTS): Promise<void> {
  for (const scope of scopes) {
    await same(index, sql, `/dashboard?${scope}`, what);
    for (const name of REPORTS) await same(index, sql, `/reports/${name}?${scope}`, what);
  }
  for (const query of exports) await same(index, sql, `/sales/export?${query}`, what);
}

/** The repo of the backend over the index. */
function repoOf(backend: PersistenceBackend): PetshopRepo {
  return backend.open({ locale: 'pt-BR', today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
}

describe.skipIf(SEARCH !== 'elastic')('the analytics over the index answer as over SQL', () => {
  it('the dashboard, every report and the export, in several scopes', async () => {
    const { index, sql, backend } = await setUp();
    // the index answers them: it holds every sale and visit
    const repo = repoOf(backend);
    expect(repo.analytics.constructor.name).toBe('SearchAnalytics');
    expect(await repo.analytics.saleCount(new SaleCriteria())).toBe(await repo.sales.count(new SaleCriteria()));
    await inStep(index, sql, 'built');
    // a product at the center of `bought-together`, and the visits' reports over a longer period
    await same(index, sql, '/reports/bought-together?period=90d&product=10', 'built');
    await same(index, sql, '/reports/visits-by-weekday?period=6m', 'built');
  });

  it('a sale paid and cancelled; a visit done and cancelled', async () => {
    const { index, sql, session, backend } = await setUp();
    const repo = repoOf(backend);
    const scopes = ['period=today', 'unit=1&period=7d'];
    const exports = ['period=7d', 'q=qwzx', 'status=cancelled&period=7d&sort=total:desc'];
    const { page } = await new ProductQuery({ unit: 1, active: true, size: 25, sort: [{ field: 'stock', desc: true }] }).run(session);
    const { sale } = await new SaleCreate({ fields: { unitId: 1, customerId: 7 } }).run(session);
    const items = [
      { kind: 'product' as const, refId: page.items[0]!.id, quantity: 2, discount: 0 },
      { kind: 'product' as const, refId: page.items[1]!.id, quantity: 1, discount: 100 },
    ];
    const { sale: cart } = await new SaleUpdate({ id: sale.id, fields: { items } }).run(session);
    const payments = [
      { method: 'pix' as const, amount: 1000, installments: 1 },
      { method: 'cash' as const, amount: cart.total - 1000, installments: 1 },
    ];
    const { taskId } = await new PaymentAuthorize({ id: sale.id, fields: { payments } }).run(session);
    await finished(session, taskId);
    const paid = await index.json('GET', '/reports/sales-by-method?unit=1&period=today');
    expect(paid.rows.find((r: { method: string }) => r.method === 'pix').value, 'the sale paid is in the facts').toBeGreaterThanOrEqual(1000);
    await inStep(index, sql, 'sale paid', scopes, exports);

    await new SaleUpdate({ id: sale.id, fields: { status: 'cancelled' } }).run(session);
    await inStep(index, sql, 'sale cancelled', scopes, exports);

    // a visit today, with two services, done and then cancelled
    const visit: Visit = {
      unit: { id: 1 },
      pet: { id: 1 },
      professional: { id: 1 },
      start: `${TODAY}T07:00`,
      end: `${TODAY}T07:30`,
      status: 'scheduled',
      services: [{ service: { id: 1 } }, { service: { id: 2 } }],
    };
    await repo.transactions.required(() => repo.visits.insert(visit));
    await inStep(index, sql, 'visit scheduled', scopes, []);
    await repo.transactions.required(() => repo.visits.update({ id: visit.id, status: 'picked_up' }, { status: 'scheduled' }, { status: 'scheduled' }));
    await inStep(index, sql, 'visit done', scopes, []);
    await repo.transactions.required(() => repo.visits.update({ id: visit.id, status: 'cancelled' }, { status: 'picked_up' }, { status: 'scheduled' }));
    await inStep(index, sql, 'visit cancelled', scopes, []);
  });

  it('the names the facts hold renamed, a product moved to another category', async () => {
    const { index, sql, session, backend } = await setUp();
    const repo = repoOf(backend);
    const scopes = ['period=30d'];
    // prettier-ignore
    const [sold] = await fetchAll(repo.sales, new SaleCriteria()
      .status().eq('paid')
      .customerId().isNotNull()
      .at().ge(`${TODAY.slice(0, 8)}01`)
      .withProjection({ id: PV.i64, customer: { id: PV.i64 }, seller: { id: PV.i64 }, unit: { id: PV.i64 } }));
    const customerId = sold!.customer!.id!;
    const sellerId = sold!.seller!.id!;

    await new CustomerUpdate({ id: customerId, fields: { name: 'Aaaa Qwzx Renomeado' } }).run(session);
    await inStep(index, sql, 'customer renamed', scopes, ['q=qwzx', 'period=30d&sort=customerName:asc', `customer=${customerId}`]);

    await new UserUpdate({ id: sellerId, fields: { name: 'Zzzz Vendedor Qwzy' } }).run(session);
    await inStep(index, sql, 'seller renamed', scopes, ['q=qwzy', 'period=30d&sort=sellerName:desc']);

    await new UnitUpdate({ id: 2, fields: { name: 'Aaaa Unidade Renomeada' } }).run(session);
    await inStep(index, sql, 'unit renamed', scopes, ['period=30d&sort=unitName:asc', 'period=7d&sort=unitName:desc,total:desc']);

    // the best seller of the period moved to a category of another top one
    const top = await index.json('GET', '/reports/top-products?period=30d');
    const categoryId = Number(String(top.tree.children[0].id).slice(1));
    const productId = Number(String(top.tree.children[0].children[0].id).slice(1));
    const other = Number(String(top.tree.children.at(-1).id).slice(1));
    // a leaf under the other top category
    // prettier-ignore
    const categories = await fetchAll(repo.categories, new CategoryCriteria()
      .withProjection({ id: PV.i64, parent: { id: PV.i64 } }));
    const roots = categoryRoots(new Map(categories.map((c) => [c.id!, c.parent?.id ?? null])));
    // prettier-ignore
    const products = await fetchAll(repo.products, new ProductCriteria()
      .withProjection({ id: PV.i64, category: { id: PV.i64 } }));
    const target = products.find((p) => roots.get(p.category!.id!) === other)!.category!.id!;
    expect(roots.get(target)).not.toBe(categoryId);
    await new ProductUpdate({ id: productId, fields: { categoryId: target } }).run(session);
    await inStep(index, sql, 'product moved', scopes, []);
    const moved = await index.json('GET', '/reports/top-products?period=30d');
    const ids = (node: { id: string; children?: unknown[] }): string[] => [node.id, ...((node.children ?? []) as { id: string }[]).flatMap(ids)];
    const under = moved.tree.children.find((c: { id: string }) => c.id === `c${other}`);
    expect(ids(under), 'the product is under its new top category').toContain(`p${productId}`);
  });
});
