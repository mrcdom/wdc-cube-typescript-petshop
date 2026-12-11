/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /products` — adds a product (generated SKU, zero stock in every unit). Managers only. 201 with the
 * product row.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type ProductDraft, type ProductRow } from './catalog_types';

/** Adds a product. */
export class ProductCreate extends RestAction<ProductCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/products' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The product fields (replaces the body). */
  fields(fields: ProductCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): ProductCreate.Outcome {
    return this.decoded(reply, { product: reply.body as ProductRow });
  }

  override encode(outcome: ProductCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.product };
  }
}

export namespace ProductCreate {
  /** The request body. */
  export type Fields = Partial<ProductDraft> & Pick<ProductDraft, 'name' | 'categoryId' | 'supplierId' | 'price' | 'cost'>;

  export interface Outcome extends RestOutcome {
    product: ProductRow;
  }

  export const Errors = {
    Invalid: CatalogErrors.Invalid,
    CategoryMissing: CatalogErrors.CategoryMissing,
    CategoryNotLeaf: CatalogErrors.CategoryNotLeaf,
    EanInvalid: CatalogErrors.EanInvalid,
    EanTaken: CatalogErrors.EanTaken,
    SupplierMissing: CatalogErrors.SupplierMissing,
    TagInvalid: CatalogErrors.TagInvalid,
  } as const;
}
