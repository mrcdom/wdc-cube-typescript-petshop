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
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { descendantsIn, memo, pathIn, productRowOf, productRowProjection, readCategoryTree } from '../shared-data';
import { assertUnit, pageWithin } from '../../rest/params';

export class ProductQueryResource extends ProductQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<ProductQuery.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const d = caller.repo;
    const unitId = this.unit;
    if (unitId !== undefined) await assertUnit(caller, unitId);
    const categoryId = this.category;
    const tags = this.tags;
    const range = this.price;
    const stock = this.stock;
    const active = this.active;
    const supplierId = this.supplier;
    const terms = this.sort;
    const size = this.size ?? PAGE_SIZES[0];
    const requested = this.page ?? 0;
    // the tree: cached while the categories do not change (memory), read once per request (SQL)
    const tree = await memo(d, 'categories:tree', [d.categories], () => readCategoryTree(d));

    // prettier-ignore
    const criteria = new ProductCriteria()
      .categoryId().in(categoryId === undefined ? undefined : descendantsIn(tree, categoryId))
      .tags().all([...tags])
      .price().between(range?.min, range?.max)
      .stockStatus().eq(stock === 'alert' ? undefined : stock)
      .alert().eq(stock === 'alert' ? true : undefined)
      .active().eq(active)
      .supplierId().eq(supplierId)
      .search().words(this.search)
      .stockOf(unitId)
      .withOrderBy(productOrderBy(terms.length ? terms : [{ field: 'name', desc: false }]))
      .withProjection(productRowProjection());

    // prettier-ignore
    let { items: products, totalItems: total } = await d.products.fetchAndCount(criteria, requested * size, size);
    const page = pageWithin(requested, total, size);
    // prettier-ignore
    if (page !== requested) products = await d.products.fetch(criteria, page * size, size);

    const items = products.map((product) => productRowOf(product, pathIn(tree, product.category?.id ?? 0)));
    return this.outcome({ page: { items, total, page, size } });
  }
}
