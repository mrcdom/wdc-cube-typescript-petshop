/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /products/:id` on the server: sem vendas, exclui o produto e o seu estoque (204); com histórico de vendas,
 * só o desativa (200 com `{ deactivated: true }`).
 */
import { ProductDelete } from 'petshop-shared-api';
import { ProductCriteria, SaleCriteria, StockLevelCriteria } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findProduct } from './catalog_mapping';

export class ProductDeleteResource extends ProductDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductDelete.Outcome> {
    const { data } = this.deps;
    const product = await findProduct(this.deps, pathId(this.pathParams['id']));
    const sold = (await data.sales.list(new SaleCriteria())).some((s) => s.items.some((i) => i.kind === 'product' && i.refId === product.id));
    if (sold) {
      // com histórico de vendas, o produto só é desativado
      await data.products.save({ ...product, active: false });
      return this.outcome({ deactivated: true });
    }
    await data.stock.delete(new StockLevelCriteria().productId().eq(product.id));
    await data.products.delete(new ProductCriteria().productId().eq(product.id));
    return this.outcome({ deactivated: false }, 204);
  }
}
