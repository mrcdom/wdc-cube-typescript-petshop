/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/:id` on the server: the product row and the stock of each unit.
 */
import { ProductGet, type ProductLevel } from 'petshop-shared-api';
import { fetchAll, StockLevelCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { productRow, stockLevelOf, stockLevelProjection, stockStatus } from '../shared-data';
import { findProduct } from './catalog_mapping';

const PV = ProjectionValues.INSTANCE;

export class ProductGetResource extends ProductGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductGet.Outcome> {
    const { repo } = this.deps;
    const product = await findProduct(this.deps, pathId(this.pathParams['id']));
    const levels: ProductLevel[] = [];
    // the product's levels with the unit's name: one query
    const ofProduct = new StockLevelCriteria()
      .productId()
      .eq(product.id)
      .withProjection({ ...stockLevelProjection(), unit: { id: PV.i64, name: PV.str } });
    for (const bean of await fetchAll(repo.stock, ofProduct)) {
      const l = stockLevelOf(bean);
      levels.push({ ...l, unitName: bean.unit?.name ?? '', status: stockStatus(l) });
    }
    return this.outcome({ product: { ...(await productRow(repo, product)), levels } });
  }
}
