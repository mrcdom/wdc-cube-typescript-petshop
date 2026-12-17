/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /products` on the server: validates the fields, adds with a new SKU and zero stock in the units. 201.
 */
import { ProductCreate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { productRow } from '../shared-data';
import { insertProduct, readProduct } from './catalog_mapping';

export class ProductCreateImpl extends ApiImpl<ProductCreate> {
  constructor() {
    super(ProductCreate);
  }

  async execute(action: ProductCreate, session: ServerSession): Promise<ProductCreate.Outcome> {
    const fields = await readProduct(session, action.fields);
    const id = await insertProduct(session, fields);
    return action.outcome({ product: (await productRow(session.repo, id))! }, 201);
  }
}
