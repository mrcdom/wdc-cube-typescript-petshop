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
 * - each stock filter's (`ok`, `low`, `out_of_stock` and `alert`) and each price bucket's (`PRICE_BUCKETS`): one count
 *   each, which every engine answers.
 */
import { PRICE_BUCKETS, ProductFacetsGet, STOCK_FILTERS, type ProductFacets } from 'petshop-shared-api';
import { Criteria, DistinctValuesRule } from 'wdc-persistence-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { assertUnit } from '../../rest/params';
import { memo, readCategoryTree } from '../shared-data';
import { productListCriteria, type ProductListFilters } from './product_list_criteria';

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

    // the facets side by side: each one a read of its own
    // prettier-ignore
    const [total, categories, tags, stock, prices] = await Promise.all([
      d.productList.count(criteria),
      d.productList.distinctValues('categoryId', Criteria.without(criteria, 'categoryId'), every),
      d.productList.distinctValues('tags',       Criteria.without(criteria, 'tags'),       every),
      Promise.all(STOCK_FILTERS.map((status) => d.productList.count(productListCriteria({ ...filters, stock: status }, tree)))),
      Promise.all(PRICE_BUCKETS.map((bucket) => d.productList.count(productListCriteria({ ...filters, price: bucket }, tree)))),
    ]);

    const facets: ProductFacets = {
      total,
      categories: categories.values.map((v) => ({ id: Number(v.value), count: v.count })),
      tags: tags.values.map((v) => ({ tag: String(v.value), count: v.count })),
      stock: STOCK_FILTERS.map((status, i) => ({ status, count: stock[i]! })),
      prices: PRICE_BUCKETS.map((bucket, i) => ({ ...bucket, count: prices[i]! })),
    };
    return action.outcome({ facets });
  }
}
