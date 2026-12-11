/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /img/product/:file` — a imagem gerada de um produto. Ação de endereço: `new ProductImageGet().id(1).url(session)`.
 */
import type { RestRoute } from '../rest_types';
import { DemoErrors } from './demo_types';
import { SvgImageAction, type ImageOutcome } from './images';

/** A imagem gerada de um produto. */
export class ProductImageGet extends SvgImageAction<ProductImageGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/img/product/:file' };
}

export namespace ProductImageGet {
  export type Outcome = ImageOutcome;

  export const Errors = { BadImageName: DemoErrors.BadImageName, NotFound: DemoErrors.ProductNotFound } as const;
}
