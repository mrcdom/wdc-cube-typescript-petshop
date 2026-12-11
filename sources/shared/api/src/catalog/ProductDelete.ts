/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /products/:id` — deletes a product without sales (204); with sales, only deactivates it (200 with
 * `{ deactivated: true }`). Managers only.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { id } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from './catalog_types';

/** Deletes (or deactivates) a product. */
export class ProductDelete extends RestAction<ProductDelete.Outcome, ProductDelete> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/products/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  // prettier-ignore
  /** The product. */
  @path('id', id) id!: number;

  protected override decode(reply: RestReply): ProductDelete.Outcome {
    return this.decoded(reply, { deactivated: !!(reply.body as { deactivated?: boolean } | undefined)?.deactivated });
  }

  override encode(outcome: ProductDelete.Outcome): RestResponse {
    return outcome.deactivated ? { status: outcome.status, body: { deactivated: true } } : { status: outcome.status };
  }
}

export namespace ProductDelete {
  export interface Outcome extends RestOutcome {
    /** It had sales: it was only deactivated. */
    deactivated: boolean;
  }

  export const Errors = {
    NotFound: CatalogErrors.ProductNotFound,
  } as const;
}
