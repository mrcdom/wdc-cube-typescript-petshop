/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /fornecedores` — inclui um fornecedor (CNPJ válido e único). Só gerentes. 201 com a linha do fornecedor.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type SupplierDraft, type SupplierRow } from './supplier_types';

/** Inclui um fornecedor. */
export class SupplierCreate extends RestAction<SupplierCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/fornecedores' };
  static override readonly profiles: RestProfiles = ['gerente'] satisfies Profile[];

  /** Os campos do fornecedor (substitui o corpo). */
  fields(fields: SupplierCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): SupplierCreate.Outcome {
    return this.decoded(reply, { supplier: reply.body as SupplierRow });
  }

  override encode(outcome: SupplierCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.supplier };
  }
}

export namespace SupplierCreate {
  /** O corpo do pedido. */
  export type Fields = Partial<SupplierDraft> & Pick<SupplierDraft, 'name' | 'cnpj' | 'leadDays'>;

  export interface Outcome extends RestOutcome {
    supplier: SupplierRow;
  }

  export const Errors = {
    Invalid: SupplierErrors.Invalid,
    CnpjInvalid: SupplierErrors.CnpjInvalid,
    CnpjTaken: SupplierErrors.CnpjTaken,
  } as const;
}
