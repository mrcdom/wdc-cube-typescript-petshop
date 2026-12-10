/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Produtos, categorias (ontologia), tags, estoque, fornecedores e pedidos de compra — área C (fase 4).
 */
import type { Category, ImportResult, Product, ProductRow, PurchaseOrder, StockLevel, StockRow, Supplier, SupplierRow } from 'petshop-contract';
import { badRequest, conflict, created, HttpError, invalid, notFound } from '../http';
import { paginate, textFilter, type Sortable } from '../query';
import { assertUnit, bodyOf, idParam, listBodyOf, queryChoice, queryId, unitOf, type Ctx, type Route } from '../route';
import {
  CategoryCriteria,
  ProductCriteria,
  PurchaseOrderCriteria,
  SaleCriteria,
  StockLevelCriteria,
  StockMovementCriteria,
  SupplierCriteria,
  UnitCriteria,
} from '../data/criteria';
import { TAG_LABELS } from '../seed/catalog';
import { textKey } from '../seed/text';
import { isValidCnpj, isValidEan, onlyDigits } from '../util/text';
import { bool, int, objects, oneOf, str, strs } from '../validate';
import { categoryAndDescendants, memo, productRow, productRowsOf, stockStatus } from './shared-data';

// ---------------------------------------------------------------- produtos

const PRODUCT_SORT: Sortable<ProductRow> = {
  id: (r) => r.id,
  sku: (r) => r.sku,
  name: (r) => r.name,
  categoryName: (r) => r.categoryName,
  price: (r) => r.price,
  cost: (r) => r.cost,
  stock: (r) => r.stock,
  supplierName: (r) => r.supplierName,
  active: (r) => r.active,
};

const STOCK_FILTERS = ['ok', 'baixo', 'zerado', 'alerta'] as const;

/** Linhas de todos os produtos para a unidade (ou todas), em cache até o catálogo ou o estoque mudar. */
function productRows(ctx: Ctx, unitId: number | undefined): Promise<ProductRow[]> {
  const d = ctx.data;
  return memo(d, `produtos:${unitId ?? 'todas'}`, [d.products, d.stock, d.categories, d.suppliers], async () => {
    return productRowsOf(d, await d.products.list(new ProductCriteria()), unitId);
  });
}

/** Faixa de preço `a..b` em reais (como o endereço leva). */
function readPriceRange(raw: string | null): [number, number] | undefined {
  if (!raw) return undefined;
  const match = /^(\d{1,7}(?:\.\d{1,2})?)\.\.(\d{1,7}(?:\.\d{1,2})?)$/.exec(raw);
  if (!match || Number(match[1]) > Number(match[2])) throw badRequest('catalog.priceRange');
  return [Math.round(Number(match[1]) * 100), Math.round(Number(match[2]) * 100)];
}

async function getProduct(ctx: Ctx, id = idParam(ctx)): Promise<Product> {
  const product = await ctx.data.products.fetchById(id);
  if (!product) throw notFound('product');
  return product;
}

async function readProduct(ctx: Ctx, body: Record<string, unknown>, current?: Product): Promise<Omit<Product, 'id' | 'sku'>> {
  const partial = current !== undefined;
  const categoryId = int(body, 'categoryId', { label: 'Categoria', required: !partial }) ?? current!.categoryId;
  const category = await ctx.data.categories.fetchById(categoryId);
  if (!category) throw invalid('catalog.categoryMissing');
  if ((await ctx.data.categories.count(new CategoryCriteria().parentId().eq(categoryId))) > 0) throw invalid('catalog.categoryLeaf');
  const ean = str(body, 'ean', { label: 'EAN', required: false }) ?? current?.ean ?? '';
  if (ean && !isValidEan(ean)) throw invalid('catalog.eanInvalid');
  if (ean && (await ctx.data.products.list(new ProductCriteria().ean().eq(ean))).some((p) => p.id !== current?.id)) throw conflict('catalog.eanTaken');
  const supplierId = int(body, 'supplierId', { label: 'Fornecedor', required: !partial }) ?? current!.supplierId;
  if (!(await ctx.data.suppliers.fetchById(supplierId))) throw invalid('catalog.supplierMissing');
  const tags = strs(body, 'tags', { label: 'Tags', required: false }) ?? current?.tags ?? [];
  for (const tag of tags) if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(tag)) throw invalid('catalog.tagInvalid', { tag });
  const price = int(body, 'price', { label: 'Preço', min: 0, required: !partial }) ?? current!.price;
  const cost = int(body, 'cost', { label: 'Custo', min: 0, required: !partial }) ?? current!.cost;
  return {
    ean,
    name: str(body, 'name', { label: 'Nome', max: 120, required: !partial }) ?? current!.name,
    categoryId,
    tags: [...new Set(tags)],
    price,
    cost,
    supplierId,
    active: bool(body, 'active', { label: 'Ativo', required: false }) ?? current?.active ?? true,
  };
}

/** Inclui o produto com SKU novo e estoque zerado em todas as unidades. */
async function insertProduct(ctx: Ctx, fields: Omit<Product, 'id' | 'sku'>): Promise<Product> {
  const draft = await ctx.data.products.create({ ...fields, sku: '' });
  const product = await ctx.data.products.save({ ...draft, sku: `PC-${String(draft.id).padStart(5, '0')}` });
  for (const unit of await ctx.data.units.list(new UnitCriteria())) {
    await ctx.data.stock.save({ productId: product.id, unitId: unit.id, quantity: 0, minimum: 2, batch: '', expires: null });
  }
  return product;
}

// ---------------------------------------------------------------- importação CSV

/** Lê uma linha de CSV com `;` ou `,` (aspas duplas). */
function csvCells(line: string, sep: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i]!;
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) cells.push(cell), (cell = '');
    else cell += c;
  }
  cells.push(cell);
  return cells.map((s) => s.trim());
}

/**
 * Importa produtos de CSV com cabeçalho: `sku;nome;categoria;preco;custo;fornecedor;ean;tags` (preço e
 * custo em reais, com vírgula ou ponto; categoria e fornecedor por id; tags separadas por `|`). Com
 * `sku` existente, atualiza; sem `sku`, inclui.
 */
async function importCsv(ctx: Ctx, csv: string): Promise<ImportResult> {
  const lines = csv.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) throw invalid('catalog.fileEmpty');
  const sep = (lines[0]!.match(/;/g)?.length ?? 0) >= (lines[0]!.match(/,/g)?.length ?? 0) ? ';' : ',';
  const header = csvCells(lines[0]!, sep).map((h) => h.toLowerCase());
  const col = (name: string) => header.indexOf(name);
  for (const required of ['nome', 'categoria', 'preco']) if (col(required) < 0) throw invalid('catalog.columnMissing', { column: required });
  const money = (text: string) => Math.round(Number(text.replace(/\./g, '').replace(',', '.')) * 100);
  const result: ImportResult = { created: 0, updated: 0, errors: [] };
  const bySku = new Map((await ctx.data.products.list(new ProductCriteria())).map((p) => [p.sku, p]));
  for (const [index, line] of lines.slice(1).entries()) {
    const cells = csvCells(line, sep);
    const get = (name: string) => (col(name) >= 0 ? (cells[col(name)] ?? '') : '');
    try {
      const current = get('sku') ? bySku.get(get('sku')) : undefined;
      if (get('sku') && !current) throw invalid('catalog.skuMissing', { sku: get('sku') });
      if (!current && !get('preco')) throw invalid('catalog.priceEmpty');
      if (!current && !get('nome')) throw invalid('catalog.nameEmpty');
      // na alteração, coluna vazia mantém o valor atual
      const body: Record<string, unknown> = {};
      if (get('nome')) body['name'] = get('nome');
      if (get('categoria')) body['categoryId'] = Number(get('categoria'));
      if (get('preco')) body['price'] = money(get('preco'));
      if (get('custo')) body['cost'] = money(get('custo'));
      else if (!current) body['cost'] = Math.round(Number(body['price']) * 0.6);
      if (!current && !get('categoria')) throw invalid('catalog.categoryEmpty');
      if (get('fornecedor')) body['supplierId'] = Number(get('fornecedor'));
      else if (!current) body['supplierId'] = 1;
      if (get('ean')) body['ean'] = get('ean');
      if (get('tags')) body['tags'] = get('tags').split('|');
      if (body['price'] !== undefined && !Number.isFinite(body['price'] as number)) throw invalid('catalog.priceInvalid');
      if (current) {
        await ctx.data.products.save({ ...current, ...(await readProduct(ctx, body, current)) });
        result.updated++;
      } else {
        await insertProduct(ctx, await readProduct(ctx, body));
        result.created++;
      }
    } catch (caught) {
      result.errors.push({ line: index + 2, message: caught instanceof HttpError ? ctx.i18n.t(caught.msg) : caught instanceof Error ? caught.message : String(caught) });
    }
  }
  return result;
}

// ---------------------------------------------------------------- categorias

async function readCategories(ctx: Ctx, list: unknown[]): Promise<Category[]> {
  const categories = objects({ list }, 'list', { label: 'Categorias' }).map((o) => ({
    id: int(o, 'id', { label: 'Id', min: 1 }),
    parentId: o['parentId'] === null ? null : int(o, 'parentId', { label: 'Categoria pai' }),
    name: str(o, 'name', { label: 'Nome', max: 60 }),
    attributes: strs(o, 'attributes', { label: 'Atributos', required: false }) ?? [],
    relations: objects(o, 'relations', { label: 'Relações', required: false }).map((r) => ({
      kind: oneOf(r, 'kind', ['e_um', 'compativel_com'] as const, { label: 'Tipo de relação' }),
      targetId: int(r, 'targetId', { label: 'Destino' }),
    })),
  }));
  const ids = new Set(categories.map((c) => c.id));
  if (ids.size !== categories.length) throw invalid('catalog.categoryIdsRepeated');
  for (const c of categories) {
    if (c.parentId !== null && !ids.has(c.parentId)) throw invalid('catalog.parentMissing', { id: c.parentId });
    for (const r of c.relations) if (!ids.has(r.targetId)) throw invalid('catalog.relationMissing', { id: r.targetId });
    // sem ciclos
    const seen = new Set<number>();
    for (let p: number | null = c.id; p !== null; p = categories.find((x) => x.id === p)!.parentId) {
      if (seen.has(p)) throw invalid('catalog.cycle', { name: c.name });
      seen.add(p);
    }
  }
  for (const product of await ctx.data.products.list(new ProductCriteria())) {
    if (!ids.has(product.categoryId)) throw conflict('catalog.categoryInUse', { id: product.categoryId });
  }
  return categories;
}

// ---------------------------------------------------------------- estoque

// ---------------------------------------------------------------- fornecedores

const SUPPLIER_SORT: Sortable<SupplierRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cnpj: (r) => r.cnpj,
  leadDays: (r) => r.leadDays,
  productCount: (r) => r.productCount,
  openOrders: (r) => r.openOrders,
};

async function supplierRow(ctx: Ctx, supplier: Supplier): Promise<SupplierRow> {
  return {
    ...supplier,
    productCount: await ctx.data.products.count(new ProductCriteria().supplierId().eq(supplier.id)),
    openOrders: await ctx.data.purchaseOrders.count(new PurchaseOrderCriteria().supplierId().eq(supplier.id).status().ne('recebido')),
  };
}

async function getSupplier(ctx: Ctx, id = idParam(ctx)): Promise<Supplier> {
  const supplier = await ctx.data.suppliers.fetchById(id);
  if (!supplier) throw notFound('supplier');
  return supplier;
}

async function readSupplier(ctx: Ctx, body: Record<string, unknown>, current?: Supplier): Promise<Omit<Supplier, 'id'>> {
  const partial = current !== undefined;
  let cnpj = current?.cnpj ?? '';
  if (body['cnpj'] !== undefined || !partial) {
    cnpj = onlyDigits(str(body, 'cnpj', { label: 'CNPJ' }));
    if (!isValidCnpj(cnpj)) throw invalid('catalog.cnpjInvalid');
    if ((await ctx.data.suppliers.list(new SupplierCriteria().cnpj().eq(cnpj))).some((s) => s.id !== current?.id)) throw conflict('catalog.cnpjTaken');
  }
  const contacts =
    body['contacts'] === undefined && partial
      ? current.contacts
      : objects(body, 'contacts', { label: 'Contatos', required: false }).map((c) => ({
          name: str(c, 'name', { label: 'Nome do contato', max: 60 }),
          phone: onlyDigits(str(c, 'phone', { label: 'Telefone', required: false }) ?? ''),
          email: str(c, 'email', { label: 'E-mail', required: false, max: 120 }) ?? '',
        }));
  return {
    name: str(body, 'name', { label: 'Nome', max: 80, required: !partial }) ?? current!.name,
    cnpj,
    contacts,
    leadDays: int(body, 'leadDays', { label: 'Prazo', min: 0, max: 120, required: !partial }) ?? current!.leadDays,
  };
}

async function readOrderItems(ctx: Ctx, body: Record<string, unknown>, supplierId: number): Promise<PurchaseOrder['items']> {
  const items: PurchaseOrder['items'] = [];
  for (const o of objects(body, 'items', { label: 'Itens' })) {
    const product = await ctx.data.products.fetchById(int(o, 'productId', { label: 'Produto' }));
    if (!product) throw invalid('catalog.productMissing');
    if (product.supplierId !== supplierId) throw invalid('catalog.productNotOfSupplier', { name: product.name });
    items.push({ productId: product.id, quantity: int(o, 'quantity', { label: 'Quantidade', min: 1, max: 100_000 }), cost: int(o, 'cost', { label: 'Custo', min: 0, required: false }) ?? product.cost });
  }
  return items;
}

/** Entrada no estoque (e movimento) de um produto numa unidade. */
async function moveStock(ctx: Ctx, productId: number, unitId: number, kind: 'entrada' | 'saida' | 'ajuste', quantity: number): Promise<StockLevel> {
  const level = await ctx.data.stock.fetchById({ productId, unitId });
  if (!level) throw notFound('stock');
  const delta = kind === 'saida' ? -quantity : quantity;
  if (level.quantity + delta < 0) throw conflict('catalog.stockShort', { quantity: level.quantity });
  await ctx.data.stockMovements.create({ productId, unitId, kind, quantity: delta, at: ctx.data.context.now(), userId: ctx.user.id });
  return ctx.data.stock.save({ ...level, quantity: level.quantity + delta });
}

const CATALOG_WRITERS = ['gerente'] as const;
const STOCK_WRITERS = ['gerente', 'recepcao', 'caixa'] as const;

export const catalogRoutes: Route[] = [
  {
    method: 'GET',
    path: '/produtos',
    async run(ctx) {
      const unitId = queryId(ctx, 'unidade');
      if (unitId !== undefined) await assertUnit(ctx, unitId);
      const categoryId = queryId(ctx, 'categoria');
      const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(ctx.data, categoryId);
      const tags = (ctx.query.get('tags') ?? '').split(',').filter(Boolean);
      const range = readPriceRange(ctx.query.get('preco'));
      const stock = queryChoice(ctx, 'estoque', STOCK_FILTERS);
      const active = ctx.query.get('ativo');
      const supplierId = queryId(ctx, 'fornecedor');
      const search = textFilter<ProductRow>(ctx.query.get('q'), (r) => `${r.name} ${r.sku} ${r.ean} ${r.categoryName}`);
      const rows = (await productRows(ctx, unitId)).filter(
        (r) =>
          (!inCategory || inCategory.has(r.categoryId)) &&
          tags.every((t) => r.tags.includes(t)) &&
          (!range || (r.price >= range[0] && r.price <= range[1])) &&
          (!stock || (stock === 'alerta' ? r.stockStatus !== 'ok' : r.stockStatus === stock)) &&
          (active === null || active === '' || r.active === (active === '1' || active === 'true')) &&
          (supplierId === undefined || r.supplierId === supplierId) &&
          (!search || search(r)),
      );
      return paginate(ctx, rows, PRODUCT_SORT, [{ field: 'name', desc: false }]);
    },
  },
  {
    method: 'GET',
    path: '/produtos/:id',
    async run(ctx) {
      const product = await getProduct(ctx);
      const levels = [];
      for (const l of await ctx.data.stock.list(new StockLevelCriteria().productId().eq(product.id))) {
        levels.push({ ...l, unitName: (await ctx.data.units.fetchById(l.unitId))?.name ?? '', status: stockStatus(l) });
      }
      return { ...(await productRow(ctx.data, product)), levels };
    },
  },
  {
    method: 'POST',
    path: '/produtos',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const fields = await readProduct(ctx, await bodyOf(ctx));
      return created(await productRow(ctx.data, await insertProduct(ctx, fields)));
    },
  },
  {
    method: 'PUT',
    path: '/produtos/:id',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const current = await getProduct(ctx);
      const fields = await readProduct(ctx, await bodyOf(ctx), current);
      return productRow(ctx.data, await ctx.data.products.save({ ...current, ...fields }));
    },
  },
  {
    method: 'DELETE',
    path: '/produtos/:id',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const product = await getProduct(ctx);
      const sold = (await ctx.data.sales.list(new SaleCriteria())).some((s) => s.items.some((i) => i.kind === 'produto' && i.refId === product.id));
      if (sold) {
        // com histórico de vendas, o produto só é desativado
        await ctx.data.products.save({ ...product, active: false });
        return { deactivated: true };
      }
      await ctx.data.stock.delete(new StockLevelCriteria().productId().eq(product.id));
      await ctx.data.products.delete(new ProductCriteria().productId().eq(product.id));
      return undefined;
    },
  },
  {
    method: 'POST',
    path: '/produtos/importar',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const type = ctx.request.headers.get('Content-Type') ?? '';
      let csv: string;
      if (type.startsWith('multipart/form-data')) {
        const file = (await ctx.request.formData()).get('file');
        if (!file || typeof file === 'string') throw badRequest('catalog.fileField');
        csv = await file.text();
      } else {
        csv = await ctx.request.text();
      }
      const result = await importCsv(ctx, csv);
      const rows = result.created + result.updated + result.errors.length;
      // a importação é aplicada já; a tarefa só simula o tempo (o progresso que a tela mostra)
      const task = ctx.server.startTask('importar-produtos', Math.min(8000, 800 + rows * 40), result);
      return new Response(JSON.stringify({ taskId: task.id }), { status: 202, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    },
  },
  {
    method: 'GET',
    path: '/categorias',
    async run(ctx) {
      const d = ctx.data;
      const counts = await memo(d, 'categorias:contagem', [d.products, d.categories], async () => {
        const parents = new Map((await d.categories.list(new CategoryCriteria())).map((c) => [c.id, c.parentId]));
        const map = new Map<number, number>();
        for (const p of await d.products.list(new ProductCriteria())) for (const id of ancestors(parents, p.categoryId)) map.set(id, (map.get(id) ?? 0) + 1);
        return map;
      });
      return (await d.categories.list(new CategoryCriteria())).map((c) => ({ ...c, productCount: counts.get(c.id) ?? 0 }));
    },
  },
  {
    method: 'PUT',
    path: '/categorias',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const categories = await readCategories(ctx, await listBodyOf(ctx));
      const ids = new Set(categories.map((c) => c.id));
      for (const c of await ctx.data.categories.list(new CategoryCriteria())) {
        if (!ids.has(c.id)) await ctx.data.categories.delete(new CategoryCriteria().categoryId().eq(c.id));
      }
      const saved: Category[] = [];
      for (const c of categories) saved.push(await ctx.data.categories.save(c));
      return saved;
    },
  },
  {
    method: 'GET',
    path: '/tags',
    async run(ctx) {
      const d = ctx.data;
      const counts = await memo(d, 'tags', [d.products], async () => {
        const map = new Map<string, number>();
        for (const p of await d.products.list(new ProductCriteria())) for (const t of p.tags) map.set(t, (map.get(t) ?? 0) + 1);
        return map;
      });
      return [...counts].map(([tag, count]) => ({ tag, label: TAG_LABELS[tag]?.[textKey(d.context.locale)] ?? tag, count })).sort((a, b) => b.count - a.count);
    },
  },

  {
    method: 'GET',
    path: '/estoque',
    async run(ctx) {
      const d = ctx.data;
      const unitId = await unitOf(ctx);
      const alert = ctx.query.get('alerta') === '1' || ctx.query.get('alerta') === 'true';
      const categoryId = queryId(ctx, 'categoria');
      const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(d, categoryId);
      const rows: StockRow[] = [];
      // produtos, categorias e fornecedores lidos uma vez (antes, até três leituras por nível de estoque)
      const [levels, products, categories, suppliers] = await Promise.all([
        d.stock.list(new StockLevelCriteria().unitId().eq(unitId)),
        d.products.list(new ProductCriteria()),
        d.categories.list(new CategoryCriteria()),
        d.suppliers.list(new SupplierCriteria()),
      ]);
      const productById = new Map(products.map((p) => [p.id, p]));
      const categoryName = new Map(categories.map((c) => [c.id, c.name]));
      const supplierName = new Map(suppliers.map((s) => [s.id, s.name]));
      for (const level of levels) {
        const status = stockStatus(level);
        if (alert && status === 'ok') continue;
        const product = productById.get(level.productId);
        if (!product || (inCategory && !inCategory.has(product.categoryId))) continue;
        rows.push({
          ...level,
          sku: product.sku,
          productName: product.name,
          categoryId: product.categoryId,
          categoryName: categoryName.get(product.categoryId) ?? '',
          supplierId: product.supplierId,
          supplierName: supplierName.get(product.supplierId) ?? '',
          cost: product.cost,
          price: product.price,
          value: Math.max(0, level.quantity) * product.cost,
          status,
        });
      }
      return rows;
    },
  },
  {
    method: 'GET',
    path: '/estoque/movimentos',
    async run(ctx) {
      const unitId = await unitOf(ctx);
      const productId = queryId(ctx, 'produto');
      const criteria = new StockMovementCriteria().unitId().eq(unitId);
      if (productId !== undefined) criteria.productId().eq(productId);
      const list = await ctx.data.stockMovements.list(criteria);
      return list.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200);
    },
  },
  {
    method: 'POST',
    path: '/estoque/movimentos',
    profiles: STOCK_WRITERS,
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      await assertUnit(ctx, unitId);
      const productId = (await getProduct(ctx, int(body, 'productId', { label: 'Produto' }))).id;
      const kind = oneOf(body, 'kind', ['entrada', 'saida', 'ajuste'] as const, { label: 'Tipo' });
      const quantity = int(body, 'quantity', { label: 'Quantidade', min: kind === 'ajuste' ? -100_000 : 1, max: 100_000 });
      if (quantity === 0) throw invalid('catalog.quantityZero');
      return created(await moveStock(ctx, productId, unitId, kind, quantity));
    },
  },
  {
    method: 'POST',
    path: '/estoque/inventario',
    profiles: ['gerente'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      await assertUnit(ctx, unitId);
      let adjusted = 0;
      for (const count of objects(body, 'counts', { label: 'Contagens' })) {
        const productId = int(count, 'productId', { label: 'Produto' });
        const quantity = int(count, 'quantity', { label: 'Quantidade contada', min: 0 });
        const level = await ctx.data.stock.fetchById({ productId, unitId });
        if (!level) throw invalid('catalog.noStock', { id: productId });
        if (level.quantity === quantity) continue;
        await moveStock(ctx, productId, unitId, 'ajuste', quantity - level.quantity);
        adjusted++;
      }
      return { adjusted };
    },
  },
  {
    method: 'PUT',
    path: '/estoque/:produto/:unidade',
    profiles: ['gerente'],
    async run(ctx) {
      const unitId = idParam(ctx, 'unidade');
      await assertUnit(ctx, unitId);
      const level = await ctx.data.stock.fetchById({ productId: idParam(ctx, 'produto'), unitId });
      if (!level) throw notFound('stock');
      const body = await bodyOf(ctx);
      return ctx.data.stock.save({
        ...level,
        minimum: int(body, 'minimum', { label: 'Mínimo', min: 0, required: false }) ?? level.minimum,
        batch: str(body, 'batch', { label: 'Lote', required: false, max: 20 }) ?? level.batch,
        expires: body['expires'] === null ? null : (str(body, 'expires', { label: 'Validade', required: false, pattern: /^\d{4}-\d{2}-\d{2}$/ }) ?? level.expires),
      });
    },
  },

  {
    method: 'GET',
    path: '/fornecedores',
    async run(ctx) {
      const search = textFilter<Supplier>(ctx.query.get('q'), (s) => `${s.name} ${s.cnpj} ${s.contacts.map((c) => c.name).join(' ')}`);
      const rows: SupplierRow[] = [];
      for (const s of await ctx.data.suppliers.list(new SupplierCriteria())) if (!search || search(s)) rows.push(await supplierRow(ctx, s));
      return paginate(ctx, rows, SUPPLIER_SORT, [{ field: 'name', desc: false }]);
    },
  },
  { method: 'GET', path: '/fornecedores/:id', run: async (ctx) => supplierRow(ctx, await getSupplier(ctx)) },
  {
    method: 'POST',
    path: '/fornecedores',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const fields = await readSupplier(ctx, await bodyOf(ctx));
      return created(await supplierRow(ctx, await ctx.data.suppliers.create(fields)));
    },
  },
  {
    method: 'PUT',
    path: '/fornecedores/:id',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const current = await getSupplier(ctx);
      const fields = await readSupplier(ctx, await bodyOf(ctx), current);
      return supplierRow(ctx, await ctx.data.suppliers.save({ ...current, ...fields }));
    },
  },
  {
    method: 'DELETE',
    path: '/fornecedores/:id',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const supplier = await getSupplier(ctx);
      if (
        (await ctx.data.products.count(new ProductCriteria().supplierId().eq(supplier.id))) > 0 ||
        (await ctx.data.purchaseOrders.count(new PurchaseOrderCriteria().supplierId().eq(supplier.id))) > 0
      ) {
        throw conflict('catalog.supplierInUse');
      }
      await ctx.data.suppliers.delete(new SupplierCriteria().supplierId().eq(supplier.id));
      return undefined;
    },
  },
  {
    method: 'GET',
    path: '/fornecedores/:id/pedidos',
    async run(ctx) {
      const supplier = await getSupplier(ctx);
      const orders = (await ctx.data.purchaseOrders.list(new PurchaseOrderCriteria().supplierId().eq(supplier.id))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const result = [];
      for (const o of orders) {
        const items = [];
        for (const i of o.items) {
          const product = await ctx.data.products.fetchById(i.productId);
          items.push({ ...i, productName: product?.name ?? '', sku: product?.sku ?? '' });
        }
        result.push({ ...o, total: o.items.reduce((s, i) => s + i.cost * i.quantity, 0), items });
      }
      return result;
    },
  },
  {
    method: 'POST',
    path: '/fornecedores/:id/pedidos',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const supplier = await getSupplier(ctx);
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      await assertUnit(ctx, unitId);
      const items = await readOrderItems(ctx, body, supplier.id);
      return created(await ctx.data.purchaseOrders.create({ supplierId: supplier.id, unitId, status: 'rascunho', items, createdAt: ctx.data.context.now() }));
    },
  },
  {
    method: 'PUT',
    path: '/fornecedores/:id/pedidos/:pedido',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const supplier = await getSupplier(ctx);
      const order = await ctx.data.purchaseOrders.fetchById(idParam(ctx, 'pedido'));
      if (!order || order.supplierId !== supplier.id) throw notFound('order');
      const body = await bodyOf(ctx);
      const status = oneOf(body, 'status', ['rascunho', 'enviado', 'recebido'] as const, { label: 'Situação', required: false }) ?? order.status;
      const order2 = ['rascunho', 'enviado', 'recebido'];
      if (order2.indexOf(status) < order2.indexOf(order.status)) throw conflict('catalog.orderBack');
      if (order.status !== 'rascunho' && body['items'] !== undefined) throw conflict('catalog.orderItems');
      const items = body['items'] !== undefined ? await readOrderItems(ctx, body, supplier.id) : order.items;
      if (status === 'recebido' && order.status !== 'recebido') for (const item of items) await moveStock(ctx, item.productId, order.unitId, 'entrada', item.quantity);
      return ctx.data.purchaseOrders.save({ ...order, status, items });
    },
  },
];

/** Ids da categoria e dos ancestrais (até 10 níveis), pelo mapa id → pai. */
function ancestors(parents: Map<number, number | null>, categoryId: number): number[] {
  const ids: number[] = [];
  for (let c: number | null | undefined = categoryId; c != null && parents.has(c) && ids.length < 10; c = parents.get(c)) ids.push(c);
  return ids;
}
