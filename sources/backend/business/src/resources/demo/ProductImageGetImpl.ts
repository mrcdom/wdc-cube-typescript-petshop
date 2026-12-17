/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /img/product/:file` on the server: the drawing by root category and brand.
 */
import { ProductImageGet } from 'petshop-shared-api';
import { productSvg } from '../../images/svg';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { BRANDS } from 'petshop-backend-seed';
import { ProjectionValues } from 'wdc-persistence-domain';
import { categoryPath } from '../shared-data';
import { svgBinary } from './demo_mapping';

const PV = ProjectionValues.INSTANCE;

export class ProductImageGetImpl extends ApiImpl<ProductImageGet> {
  constructor() {
    super(ProductImageGet);
  }

  async execute(action: ProductImageGet, session: ServerSession): Promise<ProductImageGet.Outcome> {
    const { repo } = session;
    // prettier-ignore
    const found = await repo.products.fetchById(action.id, { id: PV.i64, name: PV.str, category: { id: PV.i64 } });

    if (!found) throw fail(ProductImageGet.Errors.NotFound, 'notFound.product');
    const product = { id: found.id!, name: found.name ?? '', categoryId: found.category?.id ?? 0 };
    // the drawing is chosen by the root category in Portuguese (the same in every language); the brand is not translated
    const brand = BRANDS.find((b) => product.name.includes(b)) ?? product.name.split(' ')[0]!;
    const root = (await categoryPath(repo.withLocale('pt-BR'), product.categoryId))[0] ?? '';
    return action.outcome({ image: svgBinary(productSvg({ id: product.id, name: product.name, root, brand })) });
  }
}
