/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Produtos, categorias (ontologia), tags, estoque, fornecedores e pedidos de compra — área C (fase 4).
 */
import type { Category, Product, PurchaseOrder, StockLevel, Supplier } from 'petshop-presentation/domain';
import { badRequest, conflict, created, invalid, notFound } from '../http';
import { paginate, textFilter, type Sortable } from '../query';
import { assertUnit, bodyOf, idParam, listBodyOf, queryChoice, queryId, unitOf, type Ctx, type Route } from '../route';
import { TAG_LABELS } from '../seed/catalog';
import { stockKey } from '../store/schema';
import { isValidCnpj, isValidEan, onlyDigits } from '../util/text';
import { bool, int, objects, oneOf, str, strs } from '../validate';
import { categoryAndDescendants, memo, productRow, stockStatus, type ProductRow, type StockStatus } from './shared';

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
function productRows(ctx: Ctx, unitId: number | undefined): ProductRow[] {
  return memo(ctx.db, `produtos:${unitId ?? 'todas'}`, ['produtos', 'estoque', 'categorias', 'fornecedores'], () =>
    ctx.db.c('produtos').all().map((p) => productRow(ctx.db, p, unitId)),
  );
}

/** Faixa de preço `a..b` em reais (como o endereço leva). */
function readPriceRange(raw: string | null): [number, number] | undefined {
  if (!raw) return undefined;
  const match = /^(\d{1,7}(?:\.\d{1,2})?)\.\.(\d{1,7}(?:\.\d{1,2})?)$/.exec(raw);
  if (!match || Number(match[1]) > Number(match[2])) throw badRequest('Faixa de preço inválida: use "a..b" em reais.');
  return [Math.round(Number(match[1]) * 100), Math.round(Number(match[2]) * 100)];
}

function getProduct(ctx: Ctx, id = idParam(ctx)): Product {
  const product = ctx.db.c('produtos').get(id);
  if (!product) throw notFound('Produto');
  return product;
}

function readProduct(ctx: Ctx, body: Record<string, unknown>, current?: Product): Omit<Product, 'id' | 'sku'> {
  const partial = current !== undefined;
  const categoryId = int(body, 'categoryId', { label: 'Categoria', required: !partial }) ?? current!.categoryId;
  const category = ctx.db.c('categorias').get(categoryId);
  if (!category) throw invalid('Categoria inexistente.');
  if (ctx.db.c('categorias').by('parentId', categoryId).length) throw invalid('Escolha uma categoria final (sem subcategorias).');
  const ean = str(body, 'ean', { label: 'EAN', required: false }) ?? current?.ean ?? '';
  if (ean && !isValidEan(ean)) throw invalid('EAN-13 inválido.');
  if (ean && ctx.db.c('produtos').all().some((p) => p.ean === ean && p.id !== current?.id)) throw conflict('Já existe um produto com este EAN.');
  const supplierId = int(body, 'supplierId', { label: 'Fornecedor', required: !partial }) ?? current!.supplierId;
  if (!ctx.db.c('fornecedores').get(supplierId)) throw invalid('Fornecedor inexistente.');
  const tags = strs(body, 'tags', { label: 'Tags', required: false }) ?? current?.tags ?? [];
  for (const tag of tags) if (!/^[a-z0-9][a-z0-9_-]{0,31}$/.test(tag)) throw invalid(`Tag inválida: "${tag}" (use letras minúsculas, números e hífen).`);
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
function insertProduct(ctx: Ctx, fields: Omit<Product, 'id' | 'sku'>): Product {
  const draft = ctx.db.insert('produtos', { ...fields, sku: '' });
  const product = ctx.db.put('produtos', { ...draft, sku: `PC-${String(draft.id).padStart(5, '0')}` });
  for (const unit of ctx.db.c('unidades').all()) ctx.db.put('estoque', { productId: product.id, unitId: unit.id, quantity: 0, minimum: 2, batch: '', expires: null });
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

/** Resultado da importação. */
export interface ImportResult {
  created: number;
  updated: number;
  errors: { line: number; message: string }[];
}

/**
 * Importa produtos de CSV com cabeçalho: `sku;nome;categoria;preco;custo;fornecedor;ean;tags` (preço e
 * custo em reais, com vírgula ou ponto; categoria e fornecedor por id; tags separadas por `|`). Com
 * `sku` existente, atualiza; sem `sku`, inclui.
 */
function importCsv(ctx: Ctx, csv: string): ImportResult {
  const lines = csv.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) throw invalid('Arquivo vazio.');
  const sep = (lines[0]!.match(/;/g)?.length ?? 0) >= (lines[0]!.match(/,/g)?.length ?? 0) ? ';' : ',';
  const header = csvCells(lines[0]!, sep).map((h) => h.toLowerCase());
  const col = (name: string) => header.indexOf(name);
  for (const required of ['nome', 'categoria', 'preco']) if (col(required) < 0) throw invalid(`Coluna obrigatória ausente: ${required}.`);
  const money = (text: string) => Math.round(Number(text.replace(/\./g, '').replace(',', '.')) * 100);
  const result: ImportResult = { created: 0, updated: 0, errors: [] };
  const bySku = new Map(ctx.db.c('produtos').all().map((p) => [p.sku, p]));
  lines.slice(1).forEach((line, index) => {
    const cells = csvCells(line, sep);
    const get = (name: string) => (col(name) >= 0 ? (cells[col(name)] ?? '') : '');
    try {
      const current = get('sku') ? bySku.get(get('sku')) : undefined;
      if (get('sku') && !current) throw invalid(`SKU ${get('sku')} não existe.`);
      if (!current && !get('preco')) throw invalid('Preço vazio.');
      if (!current && !get('nome')) throw invalid('Nome vazio.');
      // na alteração, coluna vazia mantém o valor atual
      const body: Record<string, unknown> = {};
      if (get('nome')) body['name'] = get('nome');
      if (get('categoria')) body['categoryId'] = Number(get('categoria'));
      if (get('preco')) body['price'] = money(get('preco'));
      if (get('custo')) body['cost'] = money(get('custo'));
      else if (!current) body['cost'] = Math.round(Number(body['price']) * 0.6);
      if (!current && !get('categoria')) throw invalid('Categoria vazia.');
      if (get('fornecedor')) body['supplierId'] = Number(get('fornecedor'));
      else if (!current) body['supplierId'] = 1;
      if (get('ean')) body['ean'] = get('ean');
      if (get('tags')) body['tags'] = get('tags').split('|');
      if (body['price'] !== undefined && !Number.isFinite(body['price'] as number)) throw invalid('Preço inválido.');
      if (current) {
        ctx.db.put('produtos', { ...current, ...readProduct(ctx, body, current) });
        result.updated++;
      } else {
        insertProduct(ctx, readProduct(ctx, body));
        result.created++;
      }
    } catch (caught) {
      result.errors.push({ line: index + 2, message: caught instanceof Error ? caught.message : String(caught) });
    }
  });
  return result;
}

// ---------------------------------------------------------------- categorias

function readCategories(ctx: Ctx, list: unknown[]): Category[] {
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
  if (ids.size !== categories.length) throw invalid('Ids de categoria repetidos.');
  for (const c of categories) {
    if (c.parentId !== null && !ids.has(c.parentId)) throw invalid(`Categoria pai ${c.parentId} não existe.`);
    for (const r of c.relations) if (!ids.has(r.targetId)) throw invalid(`Relação para categoria inexistente (${r.targetId}).`);
    // sem ciclos
    const seen = new Set<number>();
    for (let p: number | null = c.id; p !== null; p = categories.find((x) => x.id === p)!.parentId) {
      if (seen.has(p)) throw invalid(`Ciclo na árvore de categorias (${c.name}).`);
      seen.add(p);
    }
  }
  for (const product of ctx.db.c('produtos').all()) {
    if (!ids.has(product.categoryId)) throw conflict(`A categoria ${product.categoryId} tem produtos e não pode sair.`);
  }
  return categories;
}

// ---------------------------------------------------------------- estoque

/** Linha de estoque. */
type StockRow = StockLevel & { sku: string; productName: string; categoryId: number; categoryName: string; supplierId: number; supplierName: string; cost: number; price: number; value: number; status: StockStatus };

// ---------------------------------------------------------------- fornecedores

type SupplierRow = Supplier & { productCount: number; openOrders: number };

const SUPPLIER_SORT: Sortable<SupplierRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cnpj: (r) => r.cnpj,
  leadDays: (r) => r.leadDays,
  productCount: (r) => r.productCount,
  openOrders: (r) => r.openOrders,
};

function supplierRow(ctx: Ctx, supplier: Supplier): SupplierRow {
  return {
    ...supplier,
    productCount: ctx.db.c('produtos').by('supplierId', supplier.id).length,
    openOrders: ctx.db.c('pedidos').by('supplierId', supplier.id).filter((o) => o.status !== 'recebido').length,
  };
}

function getSupplier(ctx: Ctx, id = idParam(ctx)): Supplier {
  const supplier = ctx.db.c('fornecedores').get(id);
  if (!supplier) throw notFound('Fornecedor');
  return supplier;
}

function readSupplier(ctx: Ctx, body: Record<string, unknown>, current?: Supplier): Omit<Supplier, 'id'> {
  const partial = current !== undefined;
  let cnpj = current?.cnpj ?? '';
  if (body['cnpj'] !== undefined || !partial) {
    cnpj = onlyDigits(str(body, 'cnpj', { label: 'CNPJ' }));
    if (!isValidCnpj(cnpj)) throw invalid('CNPJ inválido.');
    if (ctx.db.c('fornecedores').all().some((s) => s.cnpj === cnpj && s.id !== current?.id)) throw conflict('Já existe um fornecedor com este CNPJ.');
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

function readOrderItems(ctx: Ctx, body: Record<string, unknown>, supplierId: number): PurchaseOrder['items'] {
  return objects(body, 'items', { label: 'Itens' }).map((o) => {
    const product = ctx.db.c('produtos').get(int(o, 'productId', { label: 'Produto' }));
    if (!product) throw invalid('Produto inexistente.');
    if (product.supplierId !== supplierId) throw invalid(`"${product.name}" não é deste fornecedor.`);
    return { productId: product.id, quantity: int(o, 'quantity', { label: 'Quantidade', min: 1, max: 100_000 }), cost: int(o, 'cost', { label: 'Custo', min: 0, required: false }) ?? product.cost };
  });
}

/** Entrada no estoque (e movimento) de um produto numa unidade. */
function moveStock(ctx: Ctx, productId: number, unitId: number, kind: 'entrada' | 'saida' | 'ajuste', quantity: number): StockLevel {
  const level = ctx.db.c('estoque').get(stockKey(productId, unitId));
  if (!level) throw notFound('Estoque');
  const delta = kind === 'saida' ? -quantity : quantity;
  if (level.quantity + delta < 0) throw conflict(`Estoque insuficiente (há ${level.quantity}).`);
  ctx.db.insert('movimentos', { productId, unitId, kind, quantity: delta, at: ctx.server.now(), userId: ctx.user.id });
  return ctx.db.put('estoque', { ...level, quantity: level.quantity + delta });
}

const CATALOG_WRITERS = ['gerente'] as const;
const STOCK_WRITERS = ['gerente', 'recepcao', 'caixa'] as const;

export const catalogRoutes: Route[] = [
  {
    method: 'GET',
    path: '/produtos',
    run(ctx) {
      const unitId = queryId(ctx, 'unidade');
      if (unitId !== undefined) assertUnit(ctx, unitId);
      const categoryId = queryId(ctx, 'categoria');
      const inCategory = categoryId === undefined ? undefined : categoryAndDescendants(ctx.db, categoryId);
      const tags = (ctx.query.get('tags') ?? '').split(',').filter(Boolean);
      const range = readPriceRange(ctx.query.get('preco'));
      const stock = queryChoice(ctx, 'estoque', STOCK_FILTERS);
      const active = ctx.query.get('ativo');
      const supplierId = queryId(ctx, 'fornecedor');
      const search = textFilter<ProductRow>(ctx.query.get('q'), (r) => `${r.name} ${r.sku} ${r.ean} ${r.categoryName}`);
      const rows = productRows(ctx, unitId).filter(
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
    run(ctx) {
      const product = getProduct(ctx);
      const levels = ctx.db.c('estoque').by('productId', product.id).map((l) => ({ ...l, unitName: ctx.db.c('unidades').get(l.unitId)?.name ?? '', status: stockStatus(l) }));
      return { ...productRow(ctx.db, product), levels };
    },
  },
  {
    method: 'POST',
    path: '/produtos',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      return created(productRow(ctx.db, insertProduct(ctx, readProduct(ctx, await bodyOf(ctx)))));
    },
  },
  {
    method: 'PUT',
    path: '/produtos/:id',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const current = getProduct(ctx);
      return productRow(ctx.db, ctx.db.put('produtos', { ...current, ...readProduct(ctx, await bodyOf(ctx), current) }));
    },
  },
  {
    method: 'DELETE',
    path: '/produtos/:id',
    profiles: CATALOG_WRITERS,
    run(ctx) {
      const product = getProduct(ctx);
      const sold = ctx.db.c('vendas').all().some((s) => s.items.some((i) => i.kind === 'produto' && i.refId === product.id));
      if (sold) {
        // com histórico de vendas, o produto só é desativado
        ctx.db.put('produtos', { ...product, active: false });
        return { deactivated: true };
      }
      for (const level of [...ctx.db.c('estoque').by('productId', product.id)]) ctx.db.remove('estoque', stockKey(level.productId, level.unitId));
      ctx.db.remove('produtos', product.id);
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
        if (!file || typeof file === 'string') throw badRequest('Envie o arquivo no campo "file".');
        csv = await file.text();
      } else {
        csv = await ctx.request.text();
      }
      const result = importCsv(ctx, csv);
      const rows = result.created + result.updated + result.errors.length;
      // a importação é aplicada já; a tarefa só simula o tempo (o progresso que a tela mostra)
      const task = ctx.server.startTask('importar-produtos', Math.min(8000, 800 + rows * 40), result);
      return new Response(JSON.stringify({ taskId: task.id }), { status: 202, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    },
  },
  {
    method: 'GET',
    path: '/categorias',
    run(ctx) {
      const counts = memo(ctx.db, 'categorias:contagem', ['produtos', 'categorias'], () => {
        const map = new Map<number, number>();
        for (const p of ctx.db.c('produtos').all()) for (const id of ancestors(ctx, p.categoryId)) map.set(id, (map.get(id) ?? 0) + 1);
        return map;
      });
      return ctx.db.c('categorias').all().map((c) => ({ ...c, productCount: counts.get(c.id) ?? 0 }));
    },
  },
  {
    method: 'PUT',
    path: '/categorias',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const categories = readCategories(ctx, await listBodyOf(ctx));
      const ids = new Set(categories.map((c) => c.id));
      for (const c of [...ctx.db.c('categorias').all()]) if (!ids.has(c.id)) ctx.db.remove('categorias', c.id);
      return categories.map((c) => ctx.db.put('categorias', c));
    },
  },
  {
    method: 'GET',
    path: '/tags',
    run(ctx) {
      const counts = memo(ctx.db, 'tags', ['produtos'], () => {
        const map = new Map<string, number>();
        for (const p of ctx.db.c('produtos').all()) for (const t of p.tags) map.set(t, (map.get(t) ?? 0) + 1);
        return map;
      });
      return [...counts].map(([tag, count]) => ({ tag, label: TAG_LABELS[tag] ?? tag, count })).sort((a, b) => b.count - a.count);
    },
  },

  {
    method: 'GET',
    path: '/estoque',
    run(ctx) {
      const unitId = unitOf(ctx);
      const alert = ctx.query.get('alerta') === '1' || ctx.query.get('alerta') === 'true';
      const categoryId = queryId(ctx, 'categoria');
      const inCategory = categoryId === undefined ? undefined : categoryAndDescendants(ctx.db, categoryId);
      const rows: StockRow[] = [];
      for (const level of ctx.db.c('estoque').by('unitId', unitId)) {
        const status = stockStatus(level);
        if (alert && status === 'ok') continue;
        const product = ctx.db.c('produtos').get(level.productId);
        if (!product || (inCategory && !inCategory.has(product.categoryId))) continue;
        rows.push({
          ...level,
          sku: product.sku,
          productName: product.name,
          categoryId: product.categoryId,
          categoryName: ctx.db.c('categorias').get(product.categoryId)?.name ?? '',
          supplierId: product.supplierId,
          supplierName: ctx.db.c('fornecedores').get(product.supplierId)?.name ?? '',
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
    run(ctx) {
      const unitId = unitOf(ctx);
      const productId = queryId(ctx, 'produto');
      const list = productId === undefined ? ctx.db.c('movimentos').by('unitId', unitId) : ctx.db.c('movimentos').by('productId', productId).filter((m) => m.unitId === unitId);
      return [...list].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 200);
    },
  },
  {
    method: 'POST',
    path: '/estoque/movimentos',
    profiles: STOCK_WRITERS,
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      assertUnit(ctx, unitId);
      const productId = getProduct(ctx, int(body, 'productId', { label: 'Produto' })).id;
      const kind = oneOf(body, 'kind', ['entrada', 'saida', 'ajuste'] as const, { label: 'Tipo' });
      const quantity = int(body, 'quantity', { label: 'Quantidade', min: kind === 'ajuste' ? -100_000 : 1, max: 100_000 });
      if (quantity === 0) throw invalid('Quantidade não pode ser zero.');
      return created(moveStock(ctx, productId, unitId, kind, quantity));
    },
  },
  {
    method: 'POST',
    path: '/estoque/inventario',
    profiles: ['gerente'],
    async run(ctx) {
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      assertUnit(ctx, unitId);
      let adjusted = 0;
      for (const count of objects(body, 'counts', { label: 'Contagens' })) {
        const productId = int(count, 'productId', { label: 'Produto' });
        const quantity = int(count, 'quantity', { label: 'Quantidade contada', min: 0 });
        const level = ctx.db.c('estoque').get(stockKey(productId, unitId));
        if (!level) throw invalid(`Produto ${productId} sem estoque nesta unidade.`);
        if (level.quantity === quantity) continue;
        moveStock(ctx, productId, unitId, 'ajuste', quantity - level.quantity);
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
      assertUnit(ctx, unitId);
      const level = ctx.db.c('estoque').get(stockKey(idParam(ctx, 'produto'), unitId));
      if (!level) throw notFound('Estoque');
      const body = await bodyOf(ctx);
      return ctx.db.put('estoque', {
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
    run(ctx) {
      const search = textFilter<Supplier>(ctx.query.get('q'), (s) => `${s.name} ${s.cnpj} ${s.contacts.map((c) => c.name).join(' ')}`);
      const rows = ctx.db.c('fornecedores').all().filter((s) => !search || search(s)).map((s) => supplierRow(ctx, s));
      return paginate(ctx, rows, SUPPLIER_SORT, [{ field: 'name', desc: false }]);
    },
  },
  { method: 'GET', path: '/fornecedores/:id', run: (ctx) => supplierRow(ctx, getSupplier(ctx)) },
  {
    method: 'POST',
    path: '/fornecedores',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      return created(supplierRow(ctx, ctx.db.insert('fornecedores', readSupplier(ctx, await bodyOf(ctx)))));
    },
  },
  {
    method: 'PUT',
    path: '/fornecedores/:id',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const current = getSupplier(ctx);
      return supplierRow(ctx, ctx.db.put('fornecedores', { ...current, ...readSupplier(ctx, await bodyOf(ctx), current) }));
    },
  },
  {
    method: 'DELETE',
    path: '/fornecedores/:id',
    profiles: CATALOG_WRITERS,
    run(ctx) {
      const supplier = getSupplier(ctx);
      if (ctx.db.c('produtos').by('supplierId', supplier.id).length || ctx.db.c('pedidos').by('supplierId', supplier.id).length) {
        throw conflict('O fornecedor tem produtos ou pedidos e não pode ser excluído.');
      }
      ctx.db.remove('fornecedores', supplier.id);
      return undefined;
    },
  },
  {
    method: 'GET',
    path: '/fornecedores/:id/pedidos',
    run(ctx) {
      const supplier = getSupplier(ctx);
      return [...ctx.db.c('pedidos').by('supplierId', supplier.id)]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .map((o) => ({ ...o, total: o.items.reduce((s, i) => s + i.cost * i.quantity, 0), items: o.items.map((i) => ({ ...i, productName: ctx.db.c('produtos').get(i.productId)?.name ?? '', sku: ctx.db.c('produtos').get(i.productId)?.sku ?? '' })) }));
    },
  },
  {
    method: 'POST',
    path: '/fornecedores/:id/pedidos',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const supplier = getSupplier(ctx);
      const body = await bodyOf(ctx);
      const unitId = int(body, 'unitId', { label: 'Unidade' });
      assertUnit(ctx, unitId);
      return created(ctx.db.insert('pedidos', { supplierId: supplier.id, unitId, status: 'rascunho', items: readOrderItems(ctx, body, supplier.id), createdAt: ctx.server.now() }));
    },
  },
  {
    method: 'PUT',
    path: '/fornecedores/:id/pedidos/:pedido',
    profiles: CATALOG_WRITERS,
    async run(ctx) {
      const supplier = getSupplier(ctx);
      const order = ctx.db.c('pedidos').get(idParam(ctx, 'pedido'));
      if (!order || order.supplierId !== supplier.id) throw notFound('Pedido');
      const body = await bodyOf(ctx);
      const status = oneOf(body, 'status', ['rascunho', 'enviado', 'recebido'] as const, { label: 'Situação', required: false }) ?? order.status;
      const order2 = ['rascunho', 'enviado', 'recebido'];
      if (order2.indexOf(status) < order2.indexOf(order.status)) throw conflict('O pedido não pode voltar de situação.');
      if (order.status !== 'rascunho' && body['items'] !== undefined) throw conflict('Só o rascunho pode ter os itens alterados.');
      const items = body['items'] !== undefined ? readOrderItems(ctx, body, supplier.id) : order.items;
      if (status === 'recebido' && order.status !== 'recebido') for (const item of items) moveStock(ctx, item.productId, order.unitId, 'entrada', item.quantity);
      return ctx.db.put('pedidos', { ...order, status, items });
    },
  },
];

function ancestors(ctx: Ctx, categoryId: number): number[] {
  const ids: number[] = [];
  for (let c = ctx.db.c('categorias').get(categoryId); c && ids.length < 10; c = c.parentId === null ? undefined : ctx.db.c('categorias').get(c.parentId)) ids.push(c.id);
  return ids;
}
