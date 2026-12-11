/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /fornecedores/:id` — exclui um fornecedor sem produtos nem pedidos. Só gerentes. 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors } from './supplier_types';

/** Exclui um fornecedor. */
export class SupplierDelete extends RestAction<SupplierDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/fornecedores/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O fornecedor. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): SupplierDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: SupplierDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace SupplierDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
    InUse: SupplierErrors.InUse,
  } as const;
}
