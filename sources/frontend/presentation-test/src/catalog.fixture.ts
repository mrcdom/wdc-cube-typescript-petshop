/*
 * Catalog test data (batch C): products, categories, tags, suppliers, stock, services and
 * the test doubles of the area's APIs.
 */
import {
  CategoryQuery,
  InventoryCreate,
  PRICE_BUCKETS,
  ProductFacetsGet,
  ProductGet,
  ProductQuery,
  PurchaseOrderCreate,
  PurchaseOrderQuery,
  PurchaseOrderUpdate,
  StockMovementCreate,
  StockMovementQuery,
  StockQuery,
  SupplierCreate,
  SupplierGet,
  SupplierQuery,
  SupplierUpdate,
  TagQuery,
} from 'petshop-shared-api';
import type { Page, Service } from 'petshop-frontend-presentation/domain';
import type { CategoryRow, ProductDetail, ProductRow, TagRow } from 'petshop-frontend-presentation/products';
import type { ProductFacets } from 'petshop-shared-api';
import type { ServiceCategory } from 'petshop-frontend-presentation/services';
import type { StockRow } from 'petshop-frontend-presentation/stock';
import type { OrderRow, SupplierRow } from 'petshop-frontend-presentation/suppliers';
import { ServiceCategoryQuery, ServiceCreate, ServicePriceUpdate, ServiceQuery, ServiceUpdate } from 'petshop-shared-api';
import { vi } from 'vitest';
import { mockAction } from './harness';

/**
 * The query the action sent has the given parameters, as they travel (`toHaveBeenCalledWith(queried({ q: 'x', page: 1 }))`;
 * `undefined`: not sent). Compares with the request the action builds (`request()`), so the encoding is checked too.
 */
export function queried(params: Record<string, string | number | boolean | undefined>) {
  const describe = () => `queried(${JSON.stringify(params)})`;
  return {
    asymmetricMatch(action: { request(): { path: string } }): boolean {
      const query = new URLSearchParams(action.request().path.split('?')[1] ?? '');
      return Object.entries(params).every(([name, value]) => (value === undefined ? !query.has(name) : query.get(name) === String(value)));
    },
    toString: describe,
    toAsymmetricMatcher: describe,
  };
}

/** Page and size requested (`page`, `size`). */
function pagingOf(action: { page?: number | undefined; size?: number | undefined }): { page: number; size: number } {
  return { page: action.page ?? 0, size: action.size ?? 25 };
}

export const CATEGORIES: CategoryRow[] = [
  { id: 1, parentId: null, name: 'Alimentação', attributes: ['Espécie'], relations: [], productCount: 3 },
  { id: 2, parentId: 1, name: 'Ração para cães', attributes: ['Porte'], relations: [], productCount: 2 },
  { id: 3, parentId: 1, name: 'Petiscos', attributes: [], relations: [{ kind: 'compatible_with', targetId: 2 }], productCount: 1 },
  { id: 4, parentId: null, name: 'Brinquedos', attributes: [], relations: [], productCount: 0 },
];

export const TAGS: TagRow[] = [
  { tag: 'caes', label: 'Cães', count: 3 },
  { tag: 'premium', label: 'Premium', count: 1 },
];

/** The facets of the test catalog: each category's own products (2 under "Ração para cães", 1 under "Petiscos"). */
export const FACETS: ProductFacets = {
  total: 3,
  categories: [
    { id: 2, count: 2 },
    { id: 3, count: 1 },
  ],
  tags: [{ tag: 'caes', count: 3 }],
  stock: [
    { status: 'ok', count: 2 },
    { status: 'low', count: 1 },
    { status: 'out_of_stock', count: 0 },
    { status: 'alert', count: 1 },
  ],
  prices: PRICE_BUCKETS.map((bucket, i) => ({ ...bucket, count: i === 0 ? 1 : i === 1 ? 2 : 0 })),
};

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
    imageUrl: `img/product/${id}.svg`,
    ...extra,
  };
}

export function productDetail(id: number): ProductDetail {
  return {
    ...productRow(id),
    levels: [
      { productId: id, unitId: 1, quantity: 10, minimum: 2, batch: 'L1', expires: '2027-01-31', unitName: 'São Paulo', status: 'ok' },
      { productId: id, unitId: 2, quantity: 0, minimum: 2, batch: '', expires: null, unitName: 'Campinas', status: 'out_of_stock' },
    ],
  };
}

/** Page of products (fixed `total`; the requested page comes back, capped at the last one). */
export function productPage(query: { page: number; size: number }, total = 60): Page<ProductRow> {
  const last = Math.max(0, Math.ceil(total / query.size) - 1);
  const page = Math.min(query.page, last);
  const count = Math.min(query.size, total - page * query.size);
  return { items: Array.from({ length: Math.max(0, count) }, (_, i) => productRow(page * query.size + i + 1)), total, page, size: query.size };
}

/**
 * Wires the test doubles of the product actions. The suppliers (the choice in the product record) only if nobody wired them before
 * (`mockSuppliers` has the full list).
 */
export function mockProducts(total = 60) {
  const supplied = vi.isMockFunction(SupplierQuery.prototype.run);
  return {
    list: mockAction(ProductQuery, (action) => ({ page: productPage(pagingOf(action), total) })),
    get: mockAction(ProductGet, (action) => ({ product: productDetail(action.id) })),
    categories: mockAction(CategoryQuery, () => ({ categories: CATEGORIES })),
    tags: mockAction(TagQuery, () => ({ tags: TAGS })),
    facets: mockAction(ProductFacetsGet, () => ({ facets: FACETS })),
    ...(!supplied && {
      suppliers: mockAction(SupplierQuery, () => ({ page: { items: [{ ...supplierRow(7), name: 'Casa Aurora' }], total: 1, page: 0, size: 100 } })),
    }),
  };
}

export const SERVICE_CATEGORIES: ServiceCategory[] = [
  { id: 'bath', name: 'Banho', color: '#4f9bd9' },
  { id: 'grooming', name: 'Tosa', color: '#8c6bc8' },
];

export const SERVICES: Service[] = [
  { id: 1, category: 'bath', name: 'Banho tradicional', minutes: 60, prices: { S: 4500, M: 6100, L: 8200, XL: 11100 }, color: '#4f9bd9' },
  { id: 2, category: 'bath', name: 'Banho pelo curto', minutes: 45, prices: { S: 4000, M: 5200, L: 6800, XL: 8800 }, color: '#4f9bd9' },
  { id: 3, category: 'grooming', name: 'Tosa higiênica', minutes: 30, prices: { S: 3500, M: 4600, L: 5900, XL: 7700 }, color: '#8c6bc8' },
];

/**
 * Wires the test doubles of the service actions. Each double is a `vi.fn` with the former signature (\`update(id, changes)\`,
 * \`savePrices(list)\`...), called by the actions with the parameters they built.
 */
export function mockServices() {
  const api = {
    list: vi.fn(async (_category?: string): Promise<Service[]> => SERVICES),
    categories: vi.fn(async (): Promise<ServiceCategory[]> => SERVICE_CATEGORIES),
    savePrices: vi.fn(async (_list: ServicePriceUpdate.Fields): Promise<Service[]> => []),
    update: vi.fn(async (id: number, _changes: ServiceUpdate.Fields): Promise<Service> => SERVICES.find((s) => s.id === id)!),
    create: vi.fn(async (draft: ServiceCreate.Fields): Promise<Service> => ({ id: 99, color: '', ...draft })),
  };
  mockAction(ServiceQuery, async (action) => ({
    services: await (action.category === undefined ? api.list() : api.list(action.category)),
  }));
  mockAction(ServiceCategoryQuery, async () => ({ categories: await api.categories() }));
  mockAction(ServicePriceUpdate, async (action) => ({ services: await api.savePrices(action.request().body as ServicePriceUpdate.Fields) }));
  mockAction(ServiceUpdate, async (action) => ({ service: await api.update(action.id, action.fields) }));
  mockAction(ServiceCreate, async (action) => ({ service: await api.create(action.fields) }));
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
    status: quantity <= 0 ? 'out_of_stock' : quantity < 5 ? 'low' : 'ok',
    ...extra,
  };
}

export const STOCK: StockRow[] = [stockRow(1, 10), stockRow(2, 3), stockRow(3, 0, { categoryName: 'Petiscos', supplierName: 'Atacado Ipê' })];

export function mockStock() {
  return {
    levels: mockAction(StockQuery, () => ({ rows: STOCK })),
    movements: mockAction(StockMovementQuery, () => ({ movements: [] })),
    move: mockAction(StockMovementCreate, () => ({ level: { productId: 1, unitId: 1, quantity: 15, minimum: 5, batch: '', expires: null } })),
    count: mockAction(InventoryCreate, () => ({ adjusted: 1 })),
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
    status: 'draft',
    createdAt: '2026-12-01T10:00',
    items: [{ productId: 1, quantity: 4, cost: 600, productName: 'Produto 1', sku: 'PC-00001' }],
    total: 2400,
  },
];

export function mockSuppliers(total = 80) {
  return {
    list: mockAction(SupplierQuery, (action) => {
      const { page, size } = pagingOf(action);
      const last = Math.ceil(total / size) - 1;
      const at = Math.min(page, last);
      return { page: { items: Array.from({ length: Math.min(size, total - at * size) }, (_, i) => supplierRow(at * size + i + 1)), total, page: at, size } };
    }),
    get: mockAction(SupplierGet, (action) => ({ supplier: supplierRow(action.id) })),
    orders: mockAction(PurchaseOrderQuery, () => ({ orders: ORDERS })),
    update: mockAction(SupplierUpdate, (action) => ({
      supplier: { ...supplierRow(action.id), ...action.fields },
    })),
    create: mockAction(SupplierCreate, (action) => ({ supplier: { ...supplierRow(81), ...action.fields } })),
    createOrder: mockAction(PurchaseOrderCreate, (action) => {
      const body = action.fields;
      return {
        order: {
          id: 9,
          supplierId: action.supplier,
          unitId: body.unitId,
          status: 'draft' as const,
          items: [...body.items],
          createdAt: '2026-12-04T09:00',
        },
      };
    }),
    updateOrder: mockAction(PurchaseOrderUpdate, (action) => {
      const body = action.fields;
      const order = {
        id: action.order,
        supplierId: action.supplier,
        unitId: 1,
        items: [],
        createdAt: '2026-12-01T10:00',
      };
      return { order: { ...order, status: body.status ?? ('draft' as const) } };
    }),
  };
}
