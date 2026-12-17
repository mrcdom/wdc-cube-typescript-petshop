/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/:id` on the server: the product row and the stock of each unit (one query: the row's projection
 * with the levels and their units' names).
 */
import { CatalogErrors, ProductGet, type ProductLevel } from 'petshop-shared-api';
import { ProjectionValues } from 'wdc-persistence-domain';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { categoryPath, productRowOf, productRowProjection, stockStatus } from '../shared-data';

const PV = ProjectionValues.INSTANCE;

export class ProductGetImpl extends ApiImpl<ProductGet> {
  constructor() {
    super(ProductGet);
  }

  async execute(action: ProductGet, session: ServerSession): Promise<ProductGet.Outcome> {
    const { repo } = session;
    // the row, with every unit's level (its unit's name, batch and expiry)
    // prettier-ignore
    const product = await repo.products.fetchById(action.id, {
      ...productRowProjection(),
      stockLevels: PV.singletonList({ unit: { id: PV.i64, name: PV.str }, quantity: PV.i32, minimum: PV.i32, batch: PV.str, expires: PV.str }),
    });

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
    return action.outcome({ product: { ...row, levels } });
  }
}
