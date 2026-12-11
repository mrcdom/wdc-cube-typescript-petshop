/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers` — adds a supplier (valid and unique CNPJ). Managers only. 201 with the supplier row.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type SupplierDraft, type SupplierRow } from './supplier_types';

/** Adds a supplier. */
export class SupplierCreate extends RestAction<SupplierCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/suppliers' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The supplier fields (replaces the body). */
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
  /** The request body. */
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
