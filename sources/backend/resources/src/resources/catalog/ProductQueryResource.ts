/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products` on the server: the rows of all products for the unit (or all units: one query with the row's
 * projection), cached until the catalog or the stock changes, filtered, sorted and paged.
 */
import { CatalogErrors, ProductQuery, type ProductRow } from 'petshop-shared-api';
import { ProductCriteria } from 'petshop-backend-domain';
import { textFilter, type Sortable } from '../../query';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { categoryAndDescendants, memo, productRows } from '../shared-data';
import { assertUnit, queryChoice, queryId, queryPage, queryText } from '../../rest/params';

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

const STOCK_FILTERS = ['ok', 'low', 'out_of_stock', 'alert'] as const;

/** Price range `a..b` in reais (as the URL carries it), in cents. */
function readPriceRange(raw: string | undefined): [number, number] | undefined {
  if (!raw) return undefined;
  const match = /^(\d{1,7}(?:\.\d{1,2})?)\.\.(\d{1,7}(?:\.\d{1,2})?)$/.exec(raw);
  if (!match || Number(match[1]) > Number(match[2])) throw fail(CatalogErrors.PriceRange, 'catalog.priceRange');
  return [Math.round(Number(match[1]) * 100), Math.round(Number(match[2]) * 100)];
}

export class ProductQueryResource extends ProductQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ProductQuery.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const d = caller.repo;
    const query = this.queryParams;
    const unitId = queryId(query, 'unit');
    if (unitId !== undefined) await assertUnit(caller, unitId);
    const categoryId = queryId(query, 'category');
    const inCategory = categoryId === undefined ? undefined : await categoryAndDescendants(d, categoryId);
    const tags = (queryText(query, 'tags') ?? '').split(',').filter(Boolean);
    const range = readPriceRange(queryText(query, 'price'));
    const stock = queryChoice(query, 'stock', STOCK_FILTERS);
    const active = queryText(query, 'active');
    const supplierId = queryId(query, 'supplier');
    const search = textFilter<ProductRow>(queryText(query, 'q'), (r) => `${r.name} ${r.sku} ${r.ean} ${r.categoryName}`);
    // cached until the catalog or the stock changes
    // prettier-ignore
    const all = await memo(d, `products:${unitId ?? 'all'}`, [d.products, d.stock, d.categories, d.suppliers], async () =>
      productRows(d, new ProductCriteria(), unitId));

    const rows = all.filter(
      (r) =>
        (!inCategory || inCategory.has(r.categoryId)) &&
        tags.every((t) => r.tags.includes(t)) &&
        (!range || (r.price >= range[0] && r.price <= range[1])) &&
        (!stock || (stock === 'alert' ? r.stockStatus !== 'ok' : r.stockStatus === stock)) &&
        (active === undefined || r.active === (active === '1' || active === 'true')) &&
        (supplierId === undefined || r.supplierId === supplierId) &&
        (!search || search(r)),
    );
    return this.outcome({ page: queryPage(query, rows, PRODUCT_SORT, [{ field: 'name', desc: false }]) });
  }
}
