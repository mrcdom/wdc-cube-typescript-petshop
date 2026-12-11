/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /products/:id` on the server: os campos ausentes ficam como estão. Ordem: id (404), produto existe (404),
 * corpo (400), campos (422/409).
 */
import { ProductUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { productRow } from '../shared-data';
import { findProduct, readProduct } from './catalog_mapping';

export class ProductUpdateResource extends ProductUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductUpdate.Outcome> {
    const current = await findProduct(this.deps, pathId(this.pathParams['id']));
    const fields = await readProduct(this.deps, objectBody(this.body), current);
    return this.outcome({ product: await productRow(this.deps.data, await this.deps.data.products.save({ ...current, ...fields })) });
  }
}
