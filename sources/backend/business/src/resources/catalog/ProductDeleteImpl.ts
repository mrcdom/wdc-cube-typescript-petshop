/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /products/:id` on the server: without sales, deletes the product and its stock (204); with a sales history,
 * only deactivates it (200 with `{ deactivated: true }`).
 */
import { ProductDelete } from 'petshop-shared-api';
import { ProductCriteria, SaleCriteria, StockLevelCriteria } from 'petshop-backend-domain';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findProduct, updateProduct } from './catalog_mapping';

export class ProductDeleteImpl extends ApiImpl<ProductDelete> {
  constructor() {
    super(ProductDelete);
  }

  async execute(action: ProductDelete, session: ServerSession): Promise<ProductDelete.Outcome> {
    const { repo } = session;
    const product = await findProduct(session, action.id);
    // prettier-ignore
    const sales = await repo.sales.count(new SaleCriteria()
      .productId().eq(product.id));
    if (sales > 0) {
      // with a sales history, the product is only deactivated
      await updateProduct(session, product, { ...product, active: false });
      return action.outcome({ deactivated: true });
    }
    await repo.stock.delete(new StockLevelCriteria().productId().eq(product.id));
    await repo.products.delete(new ProductCriteria().productId().eq(product.id));
    return action.outcome({ deactivated: false }, 204);
  }
}
