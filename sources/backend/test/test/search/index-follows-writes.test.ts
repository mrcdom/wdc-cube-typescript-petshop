/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The search index follows the writes (run with a search side: PGlite + Orama, PostgreSQL + Elasticsearch). Each kind
 * of write that changes what the product list shows goes through the actions client, against the run's server; after
 * it, the list over the index (`repo.productList`) answers what the list over SQL (`repo.products`) answers: every row
 * (of a unit and of every unit), the products touched in each language, and pages of the orders, filters and searches
 * that read what changed. The writes: a product created, updated, deleted and imported; a stock movement and a stock
 * count; a level edited; a sale paid and cancelled; a purchase order received; a category and a supplier renamed; a
 * unit created; the demo restored.
 */
import {
  CategoryQuery,
  CategoryUpdate,
  DEMO_PASSWORD,
  DemoRestore,
  InventoryCreate,
  PaymentAuthorize,
  ProductCreate,
  ProductDelete,
  ProductImport,
  ProductQuery,
  ProductUpdate,
  PurchaseOrderCreate,
  PurchaseOrderUpdate,
  SaleCreate,
  SaleUpdate,
  SessionCreate,
  StockLevelUpdate,
  StockMovementCreate,
  SupplierQuery,
  SupplierUpdate,
  TaskGet,
  type Session,
} from 'petshop-shared-api';
import { fetchAll, ProductCriteria, type Locale, type PetshopRepo } from 'petshop-backend-domain';
import type { PersistenceBackend } from 'petshop-backend-persistence';
import { ProjectionValues } from 'wdc-persistence-domain';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backendOn, newStore, SEARCH, TODAY, type Store } from '../support/backends';
import { testApi } from '../support/helpers';

const PV = ProjectionValues.INSTANCE;

/** Own base: only the actions' requests go to the in-process API. */
const BASE = 'http://search.test/api';

/** The list's row: the record, the supplier's name and the derived stock. */
// prettier-ignore
const ROW = () => ({
  id:       PV.i64,
  sku:      PV.str,
  ean:      PV.str,
  name:     PV.str,
  line:     PV.str,
  category: { id: PV.i64 },
  tags:     [],
  price:    PV.i32,
  cost:     PV.i32,
  supplier: { id: PV.i64, name: PV.str },
  active:   PV.bool,
  stock:    PV.i32,
  minimum:  PV.i32,
});

afterEach(() => vi.unstubAllGlobals());

/** A seeded store, the actions' session against an API over it, and a backend over it to compare the two lists. */
/** How long a commit waits for its drain here (the default, 500 ms, would leave a slow one to SQL's readers). */
const WAIT_ALL_MS = 60_000;

async function setUp(): Promise<{ session: Session; backend: PersistenceBackend; store: Store }> {
  const store = newStore();
  // the file checks the index itself after each write: a commit waits for its drain, however long it takes
  const api = testApi(store, { searchOutbox: { waitMs: WAIT_ALL_MS } });
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? api.handle(new Request(url.replace('http://search.test', 'http://localhost'), init)) : realFetch(url, init),
  );
  const { session } = await new SessionCreate({ fields: { login: 'ana', password: DEMO_PASSWORD } }).run({ locale: 'pt-BR', baseUrl: BASE });
  const backend = backendOn(store, TODAY, { waitMs: WAIT_ALL_MS });
  await backend.ready();
  return { session: { token: session.token, locale: 'pt-BR', baseUrl: BASE }, backend, store };
}

/** The repo of a language. */
function repoOf(backend: PersistenceBackend, locale: Locale): PetshopRepo {
  return backend.open({ locale, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
}

/** A bean as plain data (no class, no empty values): the two lists' beans compared field by field. */
function plain(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value, (_key, v: unknown) => (v === null ? undefined : v)));
}

/** Follows a task until it finishes. */
async function finished(session: Session, taskId: number): Promise<void> {
  for (;;) {
    const { task } = await new TaskGet({ id: taskId }).run(session);
    if (task.done) return;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

/**
 * The list over the index answers as the list over SQL: every row (of unit 1 and of every unit, in Portuguese), the
 * products touched (in each language), and the first page and the total of orders, filters and searches.
 */
async function expectInStep(backend: PersistenceBackend, what: string, touched: readonly number[] = [], words: readonly string[] = []): Promise<void> {
  const pt = repoOf(backend, 'pt-BR');
  for (const unit of [undefined, 1]) {
    const criteria = () => new ProductCriteria().stockOf(unit).withOrderBy('id:asc').withProjection(ROW());
    expect(plain(await fetchAll(pt.productList, criteria())), `${what}: every row, unit ${unit}`).toEqual(plain(await fetchAll(pt.products, criteria())));
  }
  for (const locale of ['pt-BR', 'en-US', 'it-IT'] as const) {
    const repo = repoOf(backend, locale);
    const pages: [string, () => ProductCriteria][] = [
      [
        'touched',
        () =>
          new ProductCriteria()
            .productId()
            .in(touched.length ? touched : [0])
            .stockOf(1),
      ],
      ['by name', () => new ProductCriteria().withOrderBy('name:asc')],
      ['by category', () => new ProductCriteria().withOrderBy('categoryName:asc,price:desc')],
      ['by supplier', () => new ProductCriteria().withOrderBy('supplierName:desc')],
      ['by the stock of unit 1', () => new ProductCriteria().stockOf(1).withOrderBy('stock:desc')],
      ['low in unit 1', () => new ProductCriteria().stockOf(1).stockStatus().eq('low').withOrderBy('stock:asc')],
      ['alerts', () => new ProductCriteria().alert().eq(true).withOrderBy('sku:desc')],
      ...words.map((q): [string, () => ProductCriteria] => [`search ${q}`, () => new ProductCriteria().search().words(q).withOrderBy('name:asc')]),
    ];
    for (const [name, criteria] of pages) {
      const over = (list: Pick<PetshopRepo['productList'], 'fetchAndCount'>) => list.fetchAndCount(criteria().withProjection(ROW()), 0, 50);
      expect(plain(await over(repo.productList)), `${what}: ${name}, ${locale}`).toEqual(plain(await over(repo.products)));
    }
  }
}

describe.skipIf(SEARCH === 'none')('the search index follows the writes', () => {
  it('starts in step: built from the database', async () => {
    const { backend } = await setUp();
    await expectInStep(backend, 'built', [1, 2, 3], ['ração', 'pc-0001', 'food dog']);
  });

  it('a product created, updated, deleted and imported', async () => {
    const { session, backend } = await setUp();
    const { categories } = await new CategoryQuery().run(session);
    const leaf = categories.find((c) => !categories.some((x) => x.parentId === c.id))!;
    const fields = { name: 'Petisco Ñandú Zyxwv', categoryId: leaf.id, supplierId: 1, price: 1000, cost: 600, tags: ['caes'] };
    const { product } = await new ProductCreate({ fields }).run(session);
    await expectInStep(backend, 'created', [product.id], ['nandu zyxwv']);

    await new ProductUpdate({ id: product.id, fields: { name: 'Água Qwvyz', price: 1290, active: false } }).run(session);
    await expectInStep(backend, 'updated', [product.id], ['agua qwvyz', 'zyxwv']);
    // renamed in Italian: Italian reads the new name, the others keep theirs
    await new ProductUpdate({ id: product.id, fields: { name: 'Acqua Vwxyz' } }).run({ ...session, locale: 'it-IT' });
    await expectInStep(backend, 'renamed in Italian', [product.id], ['vwxyz', 'qwvyz']);

    await new ProductDelete({ id: product.id }).run(session);
    await expectInStep(backend, 'deleted', [product.id], ['qwvyz']);

    const csv = 'sku;name;category;price\n;Imported Xylofone;' + leaf.id + ';10,00\nPC-00002;Renamed by import;;12,50\n';
    const { taskId } = await new ProductImport({ file: { content: new Blob([csv], { type: 'text/csv' }), name: 'products.csv' } }).run(session);
    await finished(session, taskId);
    const { page } = await new ProductQuery({ search: 'xylofone' }).run(session);
    expect(page.total).toBe(1);
    await expectInStep(backend, 'imported', [page.items[0]!.id, 2], ['xylofone', 'renamed import']);
  });

  it('a stock movement, a stock count and a level edited', async () => {
    const { session, backend } = await setUp();
    const { page } = await new ProductQuery({ unit: 1, size: 25, sort: [{ field: 'stock', desc: true }] }).run(session);
    const [a, b, c] = page.items;
    await new StockMovementCreate({ fields: { unitId: 1, productId: a!.id, kind: 'out', quantity: a!.stock } }).run(session);
    await expectInStep(backend, 'movement', [a!.id]);
    await new InventoryCreate({ fields: { unitId: 1, counts: [...[{ productId: b!.id, quantity: 1 }]] } }).run(session);
    await expectInStep(backend, 'count', [b!.id]);
    await new StockLevelUpdate({ product: c!.id, unit: 1, fields: { minimum: c!.stock + 10 } }).run(session);
    await expectInStep(backend, 'level edited', [c!.id]);
  });

  it('a sale paid and cancelled; a purchase order received', async () => {
    const { session, backend } = await setUp();
    const { page } = await new ProductQuery({ unit: 1, active: true, size: 25, sort: [{ field: 'stock', desc: true }] }).run(session);
    const product = page.items[0]!;
    const { sale } = await new SaleCreate({ fields: { unitId: 1 } }).run(session);
    const items = [{ kind: 'product' as const, refId: product.id, quantity: product.stock, discount: 0 }];
    const { sale: cart } = await new SaleUpdate({ id: sale.id, fields: { items } }).run(session);
    const { taskId } = await new PaymentAuthorize({ id: sale.id, fields: { payments: [{ method: 'pix', amount: cart.total, installments: 1 }] } }).run(session);
    await finished(session, taskId);
    await expectInStep(backend, 'sale paid', [product.id]);
    await new SaleUpdate({ id: sale.id, fields: { status: 'cancelled' } }).run(session);
    await expectInStep(backend, 'sale cancelled', [product.id]);

    const { page: suppliers } = await new SupplierQuery({ size: 100 }).run(session);
    const supplier = suppliers.items.find((s) => s.productCount > 0)!;
    const { page: ofSupplier } = await new ProductQuery({ supplier: supplier.id, unit: 1, size: 25 }).run(session);
    const bought = ofSupplier.items[0]!;
    const { order } = await new PurchaseOrderCreate({
      supplier: supplier.id,
      fields: { unitId: 1, items: [...[{ productId: bought.id, quantity: 40, cost: 100 }]] },
    }).run(session);
    await new PurchaseOrderUpdate({ supplier: supplier.id, order: order.id, fields: { status: 'sent' } }).run(session);
    await new PurchaseOrderUpdate({ supplier: supplier.id, order: order.id, fields: { status: 'received' } }).run(session);
    await expectInStep(backend, 'purchase order received', [bought.id]);
  });

  it('a category and a supplier renamed', async () => {
    const { session, backend } = await setUp();
    const { categories } = await new CategoryQuery().run(session);
    const used = categories.find((c) => c.productCount > 0 && !categories.some((x) => x.parentId === c.id))!;
    const model = categories.map(({ productCount: _, ...c }) => (c.id === used.id ? { ...c, name: '000 Primeira Kwyjibo' } : c));
    await new CategoryUpdate({ categories: model }).run(session);
    const { page: inCategory } = await new ProductQuery({ category: used.id, size: 25 }).run(session);
    await expectInStep(
      backend,
      'category renamed',
      inCategory.items.map((p) => p.id),
      ['kwyjibo'],
    );

    const { page: suppliers } = await new SupplierQuery({ size: 100 }).run(session);
    const supplier = suppliers.items.find((s) => s.productCount > 0)!;
    await new SupplierUpdate({ id: supplier.id, fields: { name: 'Zzz Último Fornecedor' } }).run(session);
    const { page: ofSupplier } = await new ProductQuery({ supplier: supplier.id, size: 25 }).run(session);
    await expectInStep(
      backend,
      'supplier renamed',
      ofSupplier.items.map((p) => p.id),
    );
  });

  it('a unit created: every product has its level there (none: out of stock)', async () => {
    const { backend } = await setUp();
    const repo = repoOf(backend, 'pt-BR');
    const unit = { name: 'Nova', city: 'Campinas', state: 'SP', lat: -22.9, long: -47.06, hours: [], holidays: [], monthlyGoal: 1000 };
    await repo.transactions.required(() => repo.units.insert(unit));
    const id = (unit as { id?: number }).id!;
    const criteria = () => new ProductCriteria().stockOf(id).stockStatus().eq('out_of_stock').withProjection({ id: PV.i64, stock: PV.i32 });
    expect(await repo.productList.count(criteria())).toBe(await repo.products.count(criteria()));
    expect(plain(await repo.productList.fetch(criteria().withOrderBy('name:asc'), 0, 20))).toEqual(
      plain(await repo.products.fetch(criteria().withOrderBy('name:asc'), 0, 20)),
    );
    await expectInStep(backend, 'unit created', [1]);
  });

  it('the demo restored: the index is built again', async () => {
    const { session, backend } = await setUp();
    await new ProductUpdate({ id: 1, fields: { name: 'Before the restore Qqzzx' } }).run(session);
    await expectInStep(backend, 'before the restore', [1], ['qqzzx']);
    await new DemoRestore().run(session);
    await expectInStep(backend, 'restored', [1], ['qqzzx']);
    expect(await repoOf(backend, 'pt-BR').productList.count(new ProductCriteria().search().words('qqzzx'))).toBe(0);
  });
});
