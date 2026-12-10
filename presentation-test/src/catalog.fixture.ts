/*
 * Dados de teste do catálogo (lote C): produtos, categorias, tags, fornecedores, estoque, serviços e
 * os dublês das APIs da área.
 */
import type { Page, Service } from 'petshop-presentation/domain';
import { ProductsApi, type CategoryRow, type ProductDetail, type ProductQuery, type ProductRow, type TagRow } from 'petshop-presentation/products';
import type { ServiceCategory } from 'petshop-presentation/services';
import { StockApi, type StockRow } from 'petshop-presentation/stock';
import { SuppliersApi, type OrderRow, type SupplierRow } from 'petshop-presentation/suppliers';
import { ServiceCategoryQuery, ServiceCreate, ServicePriceUpdate, ServiceQuery, ServiceUpdate } from 'petshop-api';
import { vi } from 'vitest';
import { mockAction } from './harness';

export const CATEGORIES: CategoryRow[] = [
  { id: 1, parentId: null, name: 'Alimentação', attributes: ['Espécie'], relations: [], productCount: 3 },
  { id: 2, parentId: 1, name: 'Ração para cães', attributes: ['Porte'], relations: [], productCount: 2 },
  { id: 3, parentId: 1, name: 'Petiscos', attributes: [], relations: [{ kind: 'compativel_com', targetId: 2 }], productCount: 1 },
  { id: 4, parentId: null, name: 'Brinquedos', attributes: [], relations: [], productCount: 0 },
];

export const TAGS: TagRow[] = [
  { tag: 'caes', label: 'Cães', count: 3 },
  { tag: 'premium', label: 'Premium', count: 1 },
];

export function productRow(id: number, extra: Partial<ProductRow> = {}): ProductRow {
  return {
    id,
    sku: `PC-${String(id).padStart(5, '0')}`,
    ean: '',
    name: `Produto ${id}`,
    categoryId: 2,
    tags: ['caes'],
    price: 1000 * id,
    cost: 600 * id,
    supplierId: 7,
    active: true,
    categoryName: 'Ração para cães',
    categoryPath: ['Alimentação', 'Ração para cães'],
    supplierName: 'Casa Aurora',
    stock: 10,
    minimum: 2,
    stockStatus: 'ok',
    imageUrl: `img/produto/${id}.svg`,
    ...extra,
  };
}

export function productDetail(id: number): ProductDetail {
  return {
    ...productRow(id),
    levels: [
      { productId: id, unitId: 1, quantity: 10, minimum: 2, batch: 'L1', expires: '2027-01-31', unitName: 'São Paulo', status: 'ok' },
      { productId: id, unitId: 2, quantity: 0, minimum: 2, batch: '', expires: null, unitName: 'Campinas', status: 'zerado' },
    ],
  };
}

/** Página de produtos (`total` fixo; a página pedida volta, com teto na última). */
export function productPage(query: ProductQuery, total = 60): Page<ProductRow> {
  const last = Math.max(0, Math.ceil(total / query.size) - 1);
  const page = Math.min(query.page, last);
  const count = Math.min(query.size, total - page * query.size);
  return { items: Array.from({ length: Math.max(0, count) }, (_, i) => productRow(page * query.size + i + 1)), total, page, size: query.size };
}

/** Liga os dublês da API de produtos. */
export function mockProducts(total = 60) {
  const api = ProductsApi.INSTANCE;
  return {
    list: vi.spyOn(api, 'list').mockImplementation(async (query) => productPage(query, total)),
    get: vi.spyOn(api, 'get').mockImplementation(async (id) => productDetail(id)),
    categories: vi.spyOn(api, 'categories').mockResolvedValue(CATEGORIES),
    tags: vi.spyOn(api, 'tags').mockResolvedValue(TAGS),
    suppliers: vi.spyOn(api, 'suppliers').mockResolvedValue([{ id: 7, name: 'Casa Aurora' }]),
  };
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  { id: 'banho', name: 'Banho', color: '#4f9bd9' },
  { id: 'tosa', name: 'Tosa', color: '#8c6bc8' },
];

export const SERVICES: Service[] = [
  { id: 1, category: 'banho', name: 'Banho tradicional', minutes: 60, prices: { P: 4500, M: 6100, G: 8200, GG: 11100 }, color: '#4f9bd9' },
  { id: 2, category: 'banho', name: 'Banho pelo curto', minutes: 45, prices: { P: 4000, M: 5200, G: 6800, GG: 8800 }, color: '#4f9bd9' },
  { id: 3, category: 'tosa', name: 'Tosa higiênica', minutes: 30, prices: { P: 3500, M: 4600, G: 5900, GG: 7700 }, color: '#8c6bc8' },
];

/**
 * Liga os dublês das ações de serviços. Cada dublê é um `vi.fn` com a assinatura de antes (\`update(id, changes)\`,
 * \`savePrices(list)\`...), chamado pelas ações com os parâmetros que montaram.
 */
export function mockServices() {
  const api = {
    list: vi.fn(async (_category?: string): Promise<Service[]> => SERVICES),
    categories: vi.fn(async (): Promise<ServiceCategory[]> => SERVICE_CATEGORIES),
    savePrices: vi.fn(async (_list: ServicePriceUpdate.Fields): Promise<Service[]> => []),
    update: vi.fn(async (id: number, _changes: ServiceUpdate.Fields): Promise<Service> => SERVICES.find((s) => s.id === id)!),
    create: vi.fn(async (draft: ServiceCreate.Fields): Promise<Service> => ({ id: 99, color: '', ...draft })),
  };
  mockAction(ServiceQuery, async (action) => ({ services: await (action.queryParams['categoria'] === undefined ? api.list() : api.list(String(action.queryParams['categoria']))) }));
  mockAction(ServiceCategoryQuery, async () => ({ categories: await api.categories() }));
  mockAction(ServicePriceUpdate, async (action) => ({ services: await api.savePrices(action.body as ServicePriceUpdate.Fields) }));
  mockAction(ServiceUpdate, async (action) => ({ service: await api.update(Number(action.pathParams['id']), action.body as ServiceUpdate.Fields) }));
  mockAction(ServiceCreate, async (action) => ({ service: await api.create(action.body as ServiceCreate.Fields) }));
  return api;
}

export function stockRow(productId: number, quantity: number, extra: Partial<StockRow> = {}): StockRow {
  return {
    productId,
    unitId: 1,
    quantity,
    minimum: 5,
    batch: '',
    expires: null,
    sku: `PC-${productId}`,
    productName: `Produto ${productId}`,
    categoryId: 2,
    categoryName: 'Ração para cães',
    supplierId: 7,
    supplierName: 'Casa Aurora',
    cost: 1000,
    price: 2000,
    value: Math.max(0, quantity) * 1000,
    status: quantity <= 0 ? 'zerado' : quantity < 5 ? 'baixo' : 'ok',
    ...extra,
  };
}

export const STOCK: StockRow[] = [stockRow(1, 10), stockRow(2, 3), stockRow(3, 0, { categoryName: 'Petiscos', supplierName: 'Atacado Ipê' })];

export function mockStock() {
  const api = StockApi.INSTANCE;
  return {
    levels: vi.spyOn(api, 'levels').mockResolvedValue(STOCK),
    movements: vi.spyOn(api, 'movements').mockResolvedValue([]),
    move: vi.spyOn(api, 'move').mockResolvedValue({ productId: 1, unitId: 1, quantity: 15, minimum: 5, batch: '', expires: null }),
    count: vi.spyOn(api, 'count').mockResolvedValue({ adjusted: 1 }),
  };
}

export function supplierRow(id: number): SupplierRow {
  return {
    id,
    name: `Fornecedor ${id}`,
    cnpj: '11222333000181',
    contacts: [{ name: 'Ana', phone: '11987654321', email: 'ana@exemplo.com' }],
    leadDays: 7,
    productCount: 3,
    openOrders: 1,
  };
}

export const ORDERS: OrderRow[] = [
  {
    id: 5,
    supplierId: 7,
    unitId: 1,
    status: 'rascunho',
    createdAt: '2026-12-01T10:00',
    items: [{ productId: 1, quantity: 4, cost: 600, productName: 'Produto 1', sku: 'PC-00001' }],
    total: 2400,
  },
];

export function mockSuppliers(total = 80) {
  const api = SuppliersApi.INSTANCE;
  return {
    list: vi.spyOn(api, 'list').mockImplementation(async (_search, page, size) => {
      const last = Math.ceil(total / size) - 1;
      const at = Math.min(page, last);
      return { items: Array.from({ length: Math.min(size, total - at * size) }, (_, i) => supplierRow(at * size + i + 1)), total, page: at, size };
    }),
    get: vi.spyOn(api, 'get').mockImplementation(async (id) => supplierRow(id)),
    orders: vi.spyOn(api, 'orders').mockResolvedValue(ORDERS),
    update: vi.spyOn(api, 'update').mockImplementation(async (id, draft) => ({ ...supplierRow(id), ...draft })),
    create: vi.spyOn(api, 'create').mockImplementation(async (draft) => ({ ...supplierRow(81), ...draft })),
    createOrder: vi.spyOn(api, 'createOrder').mockImplementation(async (supplierId, unitId, items) => ({ id: 9, supplierId, unitId, status: 'rascunho', items: [...items], createdAt: '2026-12-04T09:00' })),
    updateOrder: vi.spyOn(api, 'updateOrder').mockImplementation(async (supplierId, orderId, change) => ({ id: orderId, supplierId, unitId: 1, status: change.status ?? 'rascunho', items: [], createdAt: '2026-12-01T10:00' })),
  };
}
