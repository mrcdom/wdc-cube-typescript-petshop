/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/:id` — a product's record, with the stock of each unit. Nonexistent:
 * `CatalogErrors.ProductNotFound` (404).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { CatalogErrors, type ProductDetail } from './catalog_types';

/** A product's record. */
export class ProductGet extends RestAction<ProductGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/products/:id' };

  /** The product. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): ProductGet.Outcome {
    return this.decoded(reply, { product: reply.body as ProductDetail });
  }

  override encode(outcome: ProductGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.product };
  }
}

export namespace ProductGet {
  export interface Outcome extends RestOutcome {
    product: ProductDetail;
  }

  export const Errors = {
    NotFound: CatalogErrors.ProductNotFound,
  } as const;
}
