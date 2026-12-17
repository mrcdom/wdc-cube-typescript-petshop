/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /products/:id` on the server: absent fields stay as they are. Order: id (404), product exists (404),
 * body (400), fields (422/409).
 */
import { ProductUpdate } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { productRow } from '../shared-data';
import { findProduct, readProduct, updateProduct } from './catalog_mapping';

export class ProductUpdateImpl extends ApiImpl<ProductUpdate> {
  constructor() {
    super(ProductUpdate);
  }

  async execute(action: ProductUpdate, session: ServerSession): Promise<ProductUpdate.Outcome> {
    const current = await findProduct(session, action.id);
    const fields = await readProduct(session, action.fields, current);
    await updateProduct(session, current, { ...current, ...fields });
    return action.outcome({ product: (await productRow(session.repo, current.id))! });
  }
}
