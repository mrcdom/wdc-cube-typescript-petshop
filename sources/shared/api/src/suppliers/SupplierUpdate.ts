/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /suppliers/:id` — changes a supplier (absent fields stay as they are). Managers only.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type SupplierDraft, type SupplierRow } from './supplier_types';

/** Changes a supplier. */
export class SupplierUpdate extends RestAction<SupplierUpdate.Outcome, SupplierUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/suppliers/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<SupplierUpdate.Outcome> = Reply.body('supplier');

  // prettier-ignore
  /** The supplier. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to save. */
  @body(object)   fields!: SupplierUpdate.Fields;
}

export namespace SupplierUpdate {
  /** The request body. */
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
