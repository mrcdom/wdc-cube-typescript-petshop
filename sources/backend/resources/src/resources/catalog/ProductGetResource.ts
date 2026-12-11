/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/:id` on the server: the product row and the stock of each unit (one query: the row's projection
 * with the levels and their units' names).
 */
import { CatalogErrors, ProductGet, type ProductLevel } from 'petshop-shared-api';
import { ProductCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { categoryPath, productRowOf, productRowProjection, stockStatus } from '../shared-data';


const PV = ProjectionValues.INSTANCE;

export class ProductGetResource extends ProductGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductGet.Outcome> {
    const { repo } = this.deps;
    const projection = {
      ...productRowProjection(),
      stockLevels: PV.singletonList({ unit: { id: PV.i64, name: PV.str }, quantity: PV.i32, minimum: PV.i32, batch: PV.str, expires: PV.str }),
    };
    const [product] = await repo.products.fetch(new ProductCriteria().productId().eq(pathId(this.pathParams['id'])).withProjection(projection), 0, 1);
    if (!product) throw fail(CatalogErrors.ProductNotFound, 'notFound.product');
    const levels: ProductLevel[] = (product.stockLevels ?? []).map((l) => {
      const level = {
        productId: product.id!,
        unitId: l.unit?.id ?? 0,
        quantity: l.quantity ?? 0,
        minimum: l.minimum ?? 0,
        batch: l.batch ?? '',
        expires: l.expires ?? null,
      };
      return { ...level, unitName: l.unit?.name ?? '', status: stockStatus(level) };
    });
    const row = productRowOf(product, await categoryPath(repo, product.category?.id ?? 0));
    return this.outcome({ product: { ...row, levels } });
  }
}
