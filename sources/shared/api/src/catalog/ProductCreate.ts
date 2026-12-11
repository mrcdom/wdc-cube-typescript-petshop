/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /products` — adds a product (generated SKU, zero stock in every unit). Managers only. 201 with the
 * product row.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type ProductDraft, type ProductRow } from './catalog_types';

/** Adds a product. */
export class ProductCreate extends RestAction<ProductCreate.Outcome, ProductCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/products' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<ProductCreate.Outcome> = Reply.body('product');

  // prettier-ignore
  /** The product fields. */
  @body(object) fields!: ProductCreate.Fields;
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
