/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/product/:file` — a product's generated image. Address action: `new ProductImageGet({ id: 1 }).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A product's generated image. */
export class ProductImageGet extends SvgImageAction<ProductImageGet.Outcome, ProductImageGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/product/:file' };
}

export namespace ProductImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.ProductNotFound } as const;
}
