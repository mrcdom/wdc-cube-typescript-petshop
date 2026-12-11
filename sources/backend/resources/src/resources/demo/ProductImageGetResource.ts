/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/product/:file` on the server: o desenho pela categoria raiz e a marca.
 */
import { ProductImageGet } from 'petshop-shared-api';
import { productSvg } from '../../images/svg';
import { fail, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { BRANDS } from 'petshop-backend-domain/seed/names';
import { categoryPath, svgBinary, svgId } from './demo_mapping';

export class ProductImageGetResource extends ProductImageGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductImageGet.Outcome> {
    const { data } = this.deps;
    const product = await data.products.fetchById(svgId(this.pathParams['file']));
    if (!product) throw fail(ProductImageGet.Errors.NotFound, 'notFound.product');
    // o desenho é escolhido pela categoria raiz em português (o mesmo em todo idioma); a marca não se traduz
    const brand = BRANDS.find((b) => product.name.includes(b)) ?? product.name.split(' ')[0]!;
    const root = (await categoryPath(data.withLocale('pt-BR'), product.categoryId))[0] ?? '';
    return this.outcome({ image: svgBinary(productSvg({ id: product.id, name: product.name, root, brand })) });
  }
}
