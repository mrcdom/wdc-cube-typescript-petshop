/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /produtos` — inclui um produto (SKU gerado, estoque zerado em todas as unidades). Só gerentes. 201 com a
 * linha do produto.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors, type ProductDraft, type ProductRow } from './catalog_types';

/** Inclui um produto. */
export class ProductCreate extends RestAction<ProductCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/produtos' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** Os campos do produto (substitui o corpo). */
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
  /** O corpo do pedido. */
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
