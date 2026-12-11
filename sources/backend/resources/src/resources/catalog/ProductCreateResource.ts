/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /products` on the server: validates the fields, adds with a new SKU and zero stock in the units. 201.
 */
import { ProductCreate } from 'petshop-shared-api';
import { objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { productRow } from '../shared-data';
import { insertProduct, readProduct } from './catalog_mapping';

export class ProductCreateResource extends ProductCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<ProductCreate.Outcome> {
    const fields = await readProduct(this.deps, objectBody(this.body));
    const id = await insertProduct(this.deps, fields);
    return this.outcome({ product: (await productRow(this.deps.repo, id))! }, 201);
  }
}
