/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /products/:id` — changes a product (absent fields stay as they are). Managers only. Returns the product
 * row.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type ProductDraft, type ProductRow } from './catalog_types';

/** Changes a product. */
export class ProductUpdate extends RestAction<ProductUpdate.Outcome, ProductUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/products/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<ProductUpdate.Outcome> = Reply.body('product');

  // prettier-ignore
  /** The product. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to save (absent ones stay as they are). */
  @body(object)   fields!: ProductUpdate.Fields;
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
