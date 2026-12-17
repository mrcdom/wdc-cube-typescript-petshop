/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/facets` on the server: the counts of the list's panel, read from the list's repository
 * (`PetshopRepo.productList`: the index or SQL) under the list's filters, each facet without its own filter
 * (`Criteria.without`, or the filters again with the facet's value in place of the chosen one):
 *
 * - the total, every filter applied;
 * - each category's own products (`distinctValues('categoryId')`; the presentation sums the descendants);
 * - each tag's products (`distinctValues('tags')`);
 * - each stock filter's (`ok`, `low`, `out_of_stock` and `alert`) and each price bucket's (`PRICE_BUCKETS`): the
 *   counts of each value under the other filters (`countEach`: the totals' statuses in one aggregate over the index;
 *   the rest, and everything over SQL, one count each).
 */
import { PRICE_BUCKETS, ProductFacetsGet, STOCK_FILTERS, type ProductFacets, type StockStatus } from 'petshop-shared-api';
import { ProductCriteria } from 'petshop-backend-domain';
import { Criteria, DistinctValuesRule } from 'wdc-persistence-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { memo, readCategoryTree } from '../shared-data';
import { productListCriteria, type ProductListFilters } from './product_list_criteria';

/** The statuses of a stock (`STOCK_FILTERS` but `alert`). */
const STOCK_STATUSES: readonly StockStatus[] = ['ok', 'low', 'out_of_stock'];

export class ProductFacetsGetImpl extends ApiImpl<ProductFacetsGet> {
  constructor() {
    super(ProductFacetsGet);
  }

  async execute(action: ProductFacetsGet, session: ServerSession): Promise<ProductFacetsGet.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const d = caller.repo;
    if (action.unit !== undefined) await assertUnit(caller, action.unit);
    const tree = await memo(d, 'categories:tree', () => readCategoryTree(d));
    // prettier-ignore
    const filters: ProductListFilters = {
      unit:     action.unit,
      category: action.category,
      tags:     action.tags,
      price:    action.price,
      stock:    action.stock,
      active:   action.active,
      supplier: action.supplier,
      search:   action.search,
    };
    const criteria = productListCriteria(filters, tree);
    const every = { limit: DistinctValuesRule.MAX_LIMIT, blank: false };
    // each stock status and each price bucket alone, under the unit's stock (the cases of `countEach`, the statuses the
    // values of `stockStatus`); `alert` is every status but `ok`, as its criterion reads it
    const stockCases = Object.fromEntries(
      STOCK_STATUSES.map((status) => [status, new ProductCriteria().stockStatus().eq(status).stockOf(action.unit)]),
    ) as Record<StockStatus, ProductCriteria>;
    const priceCases = Object.fromEntries(
      PRICE_BUCKETS.map((bucket, i) => [String(i), new ProductCriteria().price().between(bucket.min, bucket.max).stockOf(action.unit)]),
    );

    // the facets side by side: each one a read of its own
    // prettier-ignore
    const [total, categories, tags, stock, prices] = await Promise.all([
      d.productList.count(criteria),
      d.productList.distinctValues('categoryId', Criteria.without(criteria, 'categoryId'), every),
      d.productList.distinctValues('tags',       Criteria.without(criteria, 'tags'),       every),
      d.productList.countEach(productListCriteria({ ...filters, stock: undefined }, tree), stockCases, 'stockStatus'),
      d.productList.countEach(productListCriteria({ ...filters, price: undefined }, tree), priceCases),
    ]);

    const facets: ProductFacets = {
      total,
      categories: categories.values.map((v) => ({ id: Number(v.value), count: v.count })),
      tags: tags.values.map((v) => ({ tag: String(v.value), count: v.count })),
      stock: STOCK_FILTERS.map((status) => ({ status, count: status === 'alert' ? stock.low + stock.out_of_stock : stock[status] })),
      prices: PRICE_BUCKETS.map((bucket, i) => ({ ...bucket, count: prices[String(i)] ?? 0 })),
    };
    return action.outcome({ facets });
  }
}
