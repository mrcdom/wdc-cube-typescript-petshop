/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /products/:id` — changes a product (absent fields stay as they are). Managers only. Returns the product
 * row.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type ProductDraft, type ProductRow } from './catalog_types';

/** Changes a product. */
export class ProductUpdate extends RestAction<ProductUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/products/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The product. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The fields to save (replaces the body). */
  fields(fields: ProductUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): ProductUpdate.Outcome {
    return this.decoded(reply, { product: reply.body as ProductRow });
  }

  override encode(outcome: ProductUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.product };
  }
}

export namespace ProductUpdate {
  /** The request body. */
  export type Fields = Partial<ProductDraft>;

  export interface Outcome extends RestOutcome {
    product: ProductRow;
  }

  export const Errors = {
    NotFound: CatalogErrors.ProductNotFound,
    Invalid: CatalogErrors.Invalid,
    CategoryMissing: CatalogErrors.CategoryMissing,
    CategoryNotLeaf: CatalogErrors.CategoryNotLeaf,
    EanInvalid: CatalogErrors.EanInvalid,
    EanTaken: CatalogErrors.EanTaken,
    SupplierMissing: CatalogErrors.SupplierMissing,
    TagInvalid: CatalogErrors.TagInvalid,
  } as const;
}
