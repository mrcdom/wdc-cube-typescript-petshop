/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products` on the server: the filters, the order and the page go to the repository (`ProductCriteria`: the
 * category and its descendants, the tags, the price range, the stock status of the unit or of every unit, active,
 * supplier, the search words; `ProductOrderBy` terms, default by name): the page's rows (with the stock sums and the
 * supplier's name) and the total in one read (`fetchAndCount`), plus the category tree for the paths. A page past the
 * last becomes the last: read again, only in that case.
 */
import { PAGE_SIZES, ProductQuery } from 'petshop-shared-api';
import { ProductCriteria, productOrderBy } from 'petshop-backend-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { descendantsIn, memo, pathIn, productRowOf, productRowProjection, readCategoryTree } from '../shared-data';
import { assertUnit, pageWithin } from '../../rest/params';

export class ProductQueryImpl extends ApiImpl<ProductQuery> {
  constructor() {
    super(ProductQuery);
  }

  async execute(action: ProductQuery, session: ServerSession): Promise<ProductQuery.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const d = caller.repo;
    const unitId = action.unit;
    if (unitId !== undefined) await assertUnit(caller, unitId);
    const categoryId = action.category;
    const tags = action.tags;
    const range = action.price;
    const stock = action.stock;
    const active = action.active;
    const supplierId = action.supplier;
    const terms = action.sort;
    const size = action.size ?? PAGE_SIZES[0];
    const requested = action.page ?? 0;
    // the tree: read once per request
    const tree = await memo(d, 'categories:tree', () => readCategoryTree(d));

    // prettier-ignore
    const criteria = new ProductCriteria()
      .categoryId().in(categoryId === undefined ? undefined : descendantsIn(tree, categoryId))
      .tags().all([...tags])
      .price().between(range?.min, range?.max)
      .stockStatus().eq(stock === 'alert' ? undefined : stock)
      .alert().eq(stock === 'alert' ? true : undefined)
      .active().eq(active)
      .supplierId().eq(supplierId)
      .search().words(action.search)
      .stockOf(unitId)
      .withOrderBy(productOrderBy(terms.length ? terms : [{ field: 'name', desc: false }]))
      .withProjection(productRowProjection());

    // prettier-ignore
    let { items: products, totalItems: total } = await d.productList.fetchAndCount(criteria, requested * size, size);
    const page = pageWithin(requested, total, size);
    // prettier-ignore
    if (page !== requested) products = await d.productList.fetch(criteria, page * size, size);

    const items = products.map((product) => productRowOf(product, pathIn(tree, product.category?.id ?? 0)));
    return action.outcome({ page: { items, total, page, size } });
  }
}
