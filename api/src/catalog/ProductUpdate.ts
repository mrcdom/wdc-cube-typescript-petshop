/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /produtos/:id` — altera um produto (os campos ausentes ficam como estão). Só gerentes. Devolve a linha do
 * produto.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type ProductDraft, type ProductRow } from './catalog_types';

/** Altera um produto. */
export class ProductUpdate extends RestAction<ProductUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/produtos/:id' };
  static override readonly profiles: RestProfiles = ['gerente'] satisfies Profile[];

  /** O produto. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Os campos a gravar (substitui o corpo). */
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
  /** O corpo do pedido. */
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
