/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products` on the server: the filters, the order and the page go to the repository (`ProductCriteria`: the
 * category and its descendants, the tags, the price range, the stock status of the unit or of every unit, active,
 * supplier, the search words; `ProductOrderBy` terms, default by name): one count and the page's rows (with the stock
 * sums and the supplier's name), plus the category tree for the paths.
 */
import { CatalogErrors, ProductQuery } from 'petshop-shared-api';
import { PRODUCT_ORDER_FIELDS, ProductCriteria, productOrderBy } from 'petshop-backend-domain';
import { readSortParam } from '../../query';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { descendantsIn, memo, pathIn, productRowOf, productRowProjection, readCategoryTree } from '../shared-data';
import { assertUnit, pageWithin, queryChoice, queryId, queryPaging, queryText } from '../../rest/params';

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
    const tags = (queryText(query, 'tags') ?? '').split(',').filter(Boolean);
    const range = readPriceRange(queryText(query, 'price'));
    const stock = queryChoice(query, 'stock', STOCK_FILTERS);
    const active = queryText(query, 'active');
    const supplierId = queryId(query, 'supplier');
    const terms = readSortParam(queryText(query, 'sort') ?? null, PRODUCT_ORDER_FIELDS);
    const { size, requested } = queryPaging(query);
    // the tree: cached while the categories do not change (memory), read once per request (SQL)
    const tree = await memo(d, 'categories:tree', [d.categories], () => readCategoryTree(d));

    // prettier-ignore
    const criteria = new ProductCriteria()
      .categoryId().in(categoryId === undefined ? undefined : descendantsIn(tree, categoryId))
      .tags().all(tags)
      .price().between(range?.[0], range?.[1])
      .stockStatus().eq(stock === 'alert' ? undefined : stock)
      .alert().eq(stock === 'alert' ? true : undefined)
      .active().eq(active === undefined ? undefined : active === '1' || active === 'true')
      .supplierId().eq(supplierId)
      .search().words(queryText(query, 'q'))
      .stockOf(unitId);

    // prettier-ignore
    const total = await d.products.count(criteria);

    const page = pageWithin(requested, total, size);
    // prettier-ignore
    const products = await d.products.fetch(criteria
      .withOrderBy(productOrderBy(terms.length ? terms : [{ field: 'name', desc: false }]))
      .withProjection(productRowProjection()), page * size, size);

    const items = products.map((product) => productRowOf(product, pathIn(tree, product.category?.id ?? 0)));
    return this.outcome({ page: { items, total, page, size } });
  }
}
