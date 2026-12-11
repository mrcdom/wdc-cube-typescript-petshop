/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/:id` on the server: a linha do produto e o estoque de cada unidade.
 */
import { ProductGet, type ProductLevel } from 'petshop-shared-api';
import { StockLevelCriteria } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { productRow, stockStatus } from '../shared-data';
import { findProduct } from './catalog_mapping';

export class ProductGetResource extends ProductGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductGet.Outcome> {
    const { data } = this.deps;
    const product = await findProduct(this.deps, pathId(this.pathParams['id']));
    const levels: ProductLevel[] = [];
    for (const l of await data.stock.list(new StockLevelCriteria().productId().eq(product.id))) {
      levels.push({ ...l, unitName: (await data.units.fetchById(l.unitId))?.name ?? '', status: stockStatus(l) });
    }
    return this.outcome({ product: { ...(await productRow(data, product)), levels } });
  }
}
