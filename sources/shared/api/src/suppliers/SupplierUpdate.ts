/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /fornecedores/:id` — altera um fornecedor (os campos ausentes ficam como estão). Só gerentes.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type SupplierDraft, type SupplierRow } from './supplier_types';

/** Altera um fornecedor. */
export class SupplierUpdate extends RestAction<SupplierUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/fornecedores/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O fornecedor. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Os campos a gravar (substitui o corpo). */
  fields(fields: SupplierUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): SupplierUpdate.Outcome {
    return this.decoded(reply, { supplier: reply.body as SupplierRow });
  }

  override encode(outcome: SupplierUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.supplier };
  }
}

export namespace SupplierUpdate {
  /** O corpo do pedido. */
  export type Fields = Partial<SupplierDraft>;

  export interface Outcome extends RestOutcome {
    supplier: SupplierRow;
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
    Invalid: SupplierErrors.Invalid,
    CnpjInvalid: SupplierErrors.CnpjInvalid,
    CnpjTaken: SupplierErrors.CnpjTaken,
  } as const;
}
