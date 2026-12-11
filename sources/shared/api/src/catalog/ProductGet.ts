/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /products/:id` — a product's record, with the stock of each unit. Nonexistent:
 * `CatalogErrors.ProductNotFound` (404).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { CatalogErrors, type ProductDetail } from './catalog_types';

/** A product's record. */
export class ProductGet extends RestAction<ProductGet.Outcome, ProductGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/products/:id' };
  static override readonly reply: Reply<ProductGet.Outcome> = Reply.body('product');

  // prettier-ignore
  /** The product. */
  @path('id', id) id!: number;
}

export namespace ProductGet {
  export interface Outcome extends RestOutcome {
    product: ProductDetail;
  }

  export const Errors = {
    NotFound: CatalogErrors.ProductNotFound,
  } as const;
}
