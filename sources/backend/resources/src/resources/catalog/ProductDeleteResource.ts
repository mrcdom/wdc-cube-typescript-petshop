/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /products/:id` on the server: without sales, deletes the product and its stock (204); with a sales history,
 * only deactivates it (200 with `{ deactivated: true }`).
 */
import { ProductDelete } from 'petshop-shared-api';
import { ProductCriteria, SaleCriteria, StockLevelCriteria } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findProduct, updateProduct } from './catalog_mapping';

export class ProductDeleteResource extends ProductDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductDelete.Outcome> {
    const { repo } = this.deps;
    const product = await findProduct(this.deps, pathId(this.pathParams['id']));
    const sold = (await repo.sales.list(new SaleCriteria())).some((s) => s.items.some((i) => i.kind === 'product' && i.refId === product.id));
    if (sold) {
      // with a sales history, the product is only deactivated
      await updateProduct(this.deps, product, { ...product, active: false });
      return this.outcome({ deactivated: true });
    }
    await repo.stock.delete(new StockLevelCriteria().productId().eq(product.id));
    await repo.products.delete(new ProductCriteria().productId().eq(product.id));
    return this.outcome({ deactivated: false }, 204);
  }
}
