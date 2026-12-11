/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers` — adds a supplier (valid and unique CNPJ). Managers only. 201 with the supplier row.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type SupplierDraft, type SupplierRow } from './supplier_types';

/** Adds a supplier. */
export class SupplierCreate extends RestAction<SupplierCreate.Outcome, SupplierCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/suppliers' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<SupplierCreate.Outcome> = Reply.body('supplier');

  // prettier-ignore
  /** The supplier fields. */
  @body(object) fields!: SupplierCreate.Fields;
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
