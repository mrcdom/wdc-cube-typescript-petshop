/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /products/:id` on the server: absent fields stay as they are. Order: id (404), product exists (404),
 * body (400), fields (422/409).
 */
import { ProductUpdate } from 'petshop-shared-api';
import { objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { productRow } from '../shared-data';
import { findProduct, readProduct, updateProduct } from './catalog_mapping';

export class ProductUpdateResource extends ProductUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductUpdate.Outcome> {
    const current = await findProduct(this.deps, pathId(this.pathParams['id']));
    const fields = await readProduct(this.deps, objectBody(this.body), current);
    await updateProduct(this.deps, current, { ...current, ...fields });
    return this.outcome({ product: (await productRow(this.deps.repo, current.id))! });
  }
}
