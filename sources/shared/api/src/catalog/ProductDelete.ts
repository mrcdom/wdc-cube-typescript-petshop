/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /produtos/:id` — exclui um produto sem vendas (204); com vendas, só o desativa (200 com
 * `{ deactivated: true }`). Só gerentes.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from './catalog_types';

/** Exclui (ou desativa) um produto. */
export class ProductDelete extends RestAction<ProductDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/produtos/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O produto. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): ProductDelete.Outcome {
    return this.decoded(reply, { deactivated: !!(reply.body as { deactivated?: boolean } | undefined)?.deactivated });
  }

  override encode(outcome: ProductDelete.Outcome): RestResponse {
    return outcome.deactivated ? { status: outcome.status, body: { deactivated: true } } : { status: outcome.status };
  }
}

export namespace ProductDelete {
  export interface Outcome extends RestOutcome {
    /** Tinha vendas: foi só desativado. */
    deactivated: boolean;
  }

  export const Errors = {
    NotFound: CatalogErrors.ProductNotFound,
  } as const;
}
