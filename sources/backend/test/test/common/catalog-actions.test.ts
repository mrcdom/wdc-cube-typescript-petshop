/*
 * As ações de catálogo, estoque e fornecedores (assuntos `catalog`, `stock` e `suppliers`) de ponta a ponta: o
 * cliente das ações contra o servidor da rodada (worker em memória, SQL, Nest). Confere o Outcome, os erros
 * estruturados (`is` e `reason`) e as mensagens no idioma da sessão.
 */
import {
  CategoryQuery,
  CategoryUpdate,
  DEMO_PASSWORD,
  InventoryCreate,
  ProductCreate,
  ProductDelete,
  ProductGet,
  ProductImport,
  ProductQuery,
  ProductUpdate,
  PurchaseOrderCreate,
  PurchaseOrderQuery,
  PurchaseOrderUpdate,
  RestError,
  RestErrors,
  SessionCreate,
  StockLevelUpdate,
  StockMovementCreate,
  StockMovementQuery,
  StockQuery,
  SupplierCreate,
  SupplierDelete,
  SupplierGet,
  SupplierQuery,
  SupplierUpdate,
  TagQuery,
  type ImportResult,
  type Session,
  type TaskStatus,
} from 'petshop-shared-api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { testApi } from '../support/helpers';

/** Base própria: só os pedidos das ações vão à API em processo (o Nest em teste usa o `fetch` de verdade). */
const BASE = 'http://catalogo.teste/api';

beforeEach(() => {
  let api: ReturnType<typeof testApi> | undefined;
  const realFetch = globalThis.fetch;
  vi.stubGlobal('fetch', (url: string, init: RequestInit) =>
    url.startsWith(BASE) ? (api ??= testApi()).handle(new Request(url.replace('http://catalogo.teste', 'http://localhost'), init)) : realFetch(url, init),
  );
});
afterEach(() => vi.unstubAllGlobals());

async function signIn(login = 'ana', locale = 'pt-BR'): Promise<Session> {
  const { session } = await new SessionCreate().login(login).password(DEMO_PASSWORD).run({ locale, baseUrl: BASE });
  return { token: session.token, locale, baseUrl: BASE };
}

/** A falha de uma execução (ou erro do teste, se não falhou). */
async function failureOf(run: Promise<unknown>): Promise<RestError> {
  const caught = await run.then(
    () => undefined,
    (error: unknown) => error,
  );
  if (!(caught instanceof RestError)) throw new Error(`esperava RestError, veio ${String(caught)}`);
  return caught;
}

describe('catalog por ações', () => {
  it('lista com filtros e página; ficha; categorias e tags', async () => {
    const ana = await signIn();
    const { page } = await new ProductQuery()
      .size(50)
      .sort([{ field: 'price', desc: true }])
      .unit(1)
      .run(ana);
    expect(page).toMatchObject({ page: 0, size: 50 });
    expect(page.items).toHaveLength(50);
    expect(page.items[0]!.price).toBeGreaterThanOrEqual(page.items[1]!.price);
    const ranged = await new ProductQuery().price(10, 20.5).size(100).run(ana);
    expect(ranged.page.items.every((r) => r.price >= 1000 && r.price <= 2050)).toBe(true);
    const { product } = await new ProductGet().id(page.items[0]!.id).run(ana);
    expect(product.levels.length).toBeGreaterThan(0);
    const { categories } = await new CategoryQuery().run(ana);
    expect(categories.some((c) => c.productCount > 0)).toBe(true);
    const { tags } = await new TagQuery().run(ana);
    expect(tags[0]!.count).toBeGreaterThanOrEqual(tags.at(-1)!.count);

    const badRange = await failureOf(new ProductQuery().price(20, 10).run(ana));
    expect(badRange.is(ProductQuery.Errors.PriceRange)).toBe(true);
    expect(badRange.reason).toBe('catalog.price_range');
    const missing = await failureOf(new ProductGet().id(999999).run(ana));
    expect(missing.is(ProductGet.Errors.NotFound)).toBe(true);
    expect(missing.reason).toBe('catalog.product_not_found');
  });

  it('incluir (201), alterar, excluir (204); erros declarados com reason e no idioma', async () => {
    const ana = await signIn();
    const { categories } = await new CategoryQuery().run(ana);
    const leaf = categories.find((c) => !categories.some((x) => x.parentId === c.id))!;
    const parent = categories.find((c) => categories.some((x) => x.parentId === c.id))!;
    const fields = { name: 'Petisco de teste', categoryId: leaf.id, supplierId: 1, price: 1000, cost: 600 };
    const created = await new ProductCreate().fields(fields).run(ana);
    expect(created.status).toBe(201);
    expect(created.product.sku).toMatch(/^PC-\d{5}$/);
    const { product } = await new ProductUpdate().id(created.product.id).fields({ price: 1290 }).run(ana);
    expect(product.price).toBe(1290);

    const notLeaf = await failureOf(new ProductCreate().fields({ ...fields, categoryId: parent.id }).run(ana));
    expect(notLeaf.is(ProductCreate.Errors.CategoryNotLeaf)).toBe(true);
    expect(notLeaf.is(ProductCreate.Errors.CategoryMissing)).toBe(false);
    const english = await failureOf(new ProductCreate().fields({ ...fields, categoryId: parent.id }).run({ ...ana, locale: 'en-US' }));
    expect(english.reason).toBe('catalog.category_not_leaf');
    expect(english.message).not.toBe(notLeaf.message);
    const badEan = await failureOf(new ProductUpdate().id(product.id).fields({ ean: '7891234567890' }).run(ana));
    expect(badEan.is(ProductUpdate.Errors.EanInvalid)).toBe(true);
    const badTag = await failureOf(
      new ProductUpdate()
        .id(product.id)
        .fields({ tags: ['Com Espaço'] })
        .run(ana),
    );
    expect(badTag.reason).toBe('catalog.tag_invalid');
    const invalid = await failureOf(new ProductCreate().fields({ ...fields, name: '' }).run(ana));
    expect(invalid.is(ProductCreate.Errors.Invalid)).toBe(true);
    expect(invalid.reason).toBeUndefined();

    const removed = await new ProductDelete().id(product.id).run(ana);
    expect(removed).toMatchObject({ status: 204, deactivated: false });
    const bruno = await signIn('bruno');
    expect((await failureOf(new ProductCreate().fields(fields).run(bruno))).is(RestErrors.Forbidden)).toBe(true);
  });

  it('modelo de categorias: grava o mesmo; ciclo e categoria com produtos recusados', async () => {
    const ana = await signIn();
    const { categories } = await new CategoryQuery().run(ana);
    const model = categories.map(({ productCount: _, ...c }) => c);
    const { categories: saved } = await new CategoryUpdate().categories(model).run(ana);
    expect(saved).toHaveLength(model.length);
    const child = model.find((c) => c.parentId !== null)!;
    const cycle = model.map((c) => (c.id === child.parentId ? { ...c, parentId: child.id } : c));
    expect((await failureOf(new CategoryUpdate().categories(cycle).run(ana))).reason).toBe('catalog.cycle');
    const used = await failureOf(new CategoryUpdate().categories([]).run(ana));
    expect(used.is(CategoryUpdate.Errors.CategoryInUse)).toBe(true);
    expect(used.status).toBe(409);
  });

  it('importação: tarefa (202) com o resultado; planilha vazia com reason', async () => {
    const ana = await signIn();
    const csv = 'nome;categoria;preco\nPetisco importado;999999;10,00\n';
    const { status, taskId } = await new ProductImport().file(new Blob([csv], { type: 'text/csv' }), 'produtos.csv').run(ana);
    expect(status).toBe(202);
    const response = await fetch(`${BASE}/tarefas/${taskId}`, { headers: { Authorization: `Bearer ${ana.token}` } });
    const task = (await response.json()) as TaskStatus<ImportResult>;
    expect(task.kind).toBe('importar-produtos');
    const empty = await failureOf(new ProductImport().file(new Blob([''], { type: 'text/csv' }), 'vazio.csv').run(ana));
    expect(empty.is(ProductImport.Errors.FileEmpty)).toBe(true);
    const noFile = await failureOf(new ProductImport().form(new FormData()).run(ana));
    expect(noFile.reason).toBe('catalog.file_field');
    const columns = await failureOf(new ProductImport().csv('nome;preco\nx;1').run(ana));
    expect(columns.is(ProductImport.Errors.ColumnMissing)).toBe(true);
  });

  it('importação: o corpo sem formulário é a planilha, qualquer que seja o Content-Type', async () => {
    const ana = await signIn();
    const csv = 'nome;categoria;preco\nPetisco cru;999999;10,00\n';
    for (const type of [undefined, 'application/octet-stream', 'application/json']) {
      const response = await fetch(`${BASE}/produtos/importar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${ana.token}`, ...(type && { 'Content-Type': type }) },
        body: new TextEncoder().encode(csv),
      });
      expect(response.status).toBe(202);
    }
  });
});

describe('stock por ações', () => {
  it('estoque, movimentos, inventário e mínimo; erros com reason', async () => {
    const ana = await signIn();
    const { rows } = await new StockQuery().unit(1).run(ana);
    const row = rows.find((r) => r.quantity > 2)!;
    const moved = await new StockMovementCreate().unitId(1).productId(row.productId).kind('entrada').quantity(3).run(ana);
    expect(moved.status).toBe(201);
    expect(moved.level.quantity).toBe(row.quantity + 3);
    const { movements } = await new StockMovementQuery().unit(1).product(row.productId).run(ana);
    expect(movements[0]).toMatchObject({ productId: row.productId, kind: 'entrada', quantity: 3 });
    const { adjusted } = await new InventoryCreate()
      .unitId(1)
      .counts([{ productId: row.productId, quantity: row.quantity }])
      .run(ana);
    expect(adjusted).toBe(1);
    const { level } = await new StockLevelUpdate().product(row.productId).unit(1).fields({ minimum: 7, expires: null }).run(ana);
    expect(level).toMatchObject({ minimum: 7, expires: null, quantity: row.quantity });

    const short = await failureOf(
      new StockMovementCreate()
        .unitId(1)
        .productId(row.productId)
        .kind('saida')
        .quantity(row.quantity + 1)
        .run(ana),
    );
    expect(short.is(StockMovementCreate.Errors.Short)).toBe(true);
    expect(short.reason).toBe('stock.short');
    const zero = await failureOf(new StockMovementCreate().unitId(1).productId(row.productId).kind('ajuste').quantity(0).run(ana));
    expect(zero.is(StockMovementCreate.Errors.QuantityZero)).toBe(true);
    const noProduct = await failureOf(new StockMovementCreate().unitId(1).productId(999999).kind('entrada').quantity(1).run(ana));
    expect(noProduct.reason).toBe('catalog.product_not_found');
    const noStock = await failureOf(
      new InventoryCreate()
        .unitId(1)
        .counts([{ productId: 999999, quantity: 1 }])
        .run(ana),
    );
    expect(noStock.is(InventoryCreate.Errors.NoStock)).toBe(true);
    const noLevel = await failureOf(new StockLevelUpdate().product(999999).unit(1).fields({ minimum: 1 }).run(ana));
    expect(noLevel.is(StockLevelUpdate.Errors.NotFound)).toBe(true);
  });
});

describe('suppliers por ações', () => {
  it('fornecedores: lista, incluir, alterar, excluir; CNPJ e uso com reason', async () => {
    const ana = await signIn();
    const { page } = await new SupplierQuery()
      .size(100)
      .sort([{ field: 'name', desc: false }])
      .run(ana);
    expect(page.items.length).toBeGreaterThan(0);
    const busy = page.items.find((s) => s.productCount > 0)!;
    expect((await new SupplierGet().id(busy.id).run(ana)).supplier.id).toBe(busy.id);
    const created = await new SupplierCreate().fields({ name: 'Fornecedor de teste', cnpj: '11.444.777/0001-61', leadDays: 5 }).run(ana);
    expect(created.status).toBe(201);
    expect(created.supplier).toMatchObject({ cnpj: '11444777000161', productCount: 0, contacts: [] });
    const { supplier } = await new SupplierUpdate().id(created.supplier.id).fields({ leadDays: 9 }).run(ana);
    expect(supplier.leadDays).toBe(9);
    const taken = await failureOf(new SupplierCreate().fields({ name: 'Outro', cnpj: '11444777000161', leadDays: 1 }).run(ana));
    expect(taken.is(SupplierCreate.Errors.CnpjTaken)).toBe(true);
    const badCnpj = await failureOf(new SupplierUpdate().id(supplier.id).fields({ cnpj: '11111111111111' }).run(ana));
    expect(badCnpj.reason).toBe('suppliers.cnpj_invalid');
    expect((await new SupplierDelete().id(supplier.id).run(ana)).status).toBe(204);
    const inUse = await failureOf(new SupplierDelete().id(busy.id).run(ana));
    expect(inUse.is(SupplierDelete.Errors.InUse)).toBe(true);
    expect((await failureOf(new SupplierGet().id(999999).run(ana))).reason).toBe('suppliers.not_found');
  });

  it('pedidos: criar, enviar, receber (entrada no estoque); voltar e itens fora do rascunho recusados', async () => {
    const ana = await signIn();
    const { page } = await new SupplierQuery().size(100).run(ana);
    const supplier = page.items.find((s) => s.productCount > 0)!;
    const { page: products } = await new ProductQuery().supplier(supplier.id).unit(1).size(25).run(ana);
    const product = products.items[0]!;
    const created = await new PurchaseOrderCreate()
      .supplier(supplier.id)
      .unitId(1)
      .items([{ productId: product.id, quantity: 4, cost: 100 }])
      .run(ana);
    expect(created.status).toBe(201);
    expect(created.order.status).toBe('rascunho');
    const sent = await new PurchaseOrderUpdate().supplier(supplier.id).order(created.order.id).status('enviado').run(ana);
    expect(sent.order.status).toBe('enviado');
    const items = await failureOf(new PurchaseOrderUpdate().supplier(supplier.id).order(created.order.id).items([]).run(ana));
    expect(items.is(PurchaseOrderUpdate.Errors.OrderItems)).toBe(true);
    const back = await failureOf(new PurchaseOrderUpdate().supplier(supplier.id).order(created.order.id).status('rascunho').run(ana));
    expect(back.reason).toBe('suppliers.order_back');
    await new PurchaseOrderUpdate().supplier(supplier.id).order(created.order.id).status('recebido').run(ana);
    const after = (await new ProductGet().id(product.id).run(ana)).product.levels.find((l) => l.unitId === 1)!;
    expect(after.quantity).toBe(product.stock + 4);
    const { orders } = await new PurchaseOrderQuery().supplier(supplier.id).run(ana);
    expect(orders.find((o) => o.id === created.order.id)).toMatchObject({ status: 'recebido', total: 400 });

    const other = page.items.find((s) => s.id !== supplier.id)!;
    const wrong = await failureOf(
      new PurchaseOrderCreate()
        .supplier(other.id)
        .unitId(1)
        .items([{ productId: product.id, quantity: 1, cost: 1 }])
        .run(ana),
    );
    expect(wrong.is(PurchaseOrderCreate.Errors.ProductNotOfSupplier)).toBe(true);
    const missing = await failureOf(new PurchaseOrderUpdate().supplier(other.id).order(created.order.id).status('recebido').run(ana));
    expect(missing.reason).toBe('suppliers.order_not_found');
  });
});
