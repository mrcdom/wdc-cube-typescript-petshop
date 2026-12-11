/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /suppliers/:id` — deletes a supplier without products or orders. Managers only. 204.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors } from './supplier_types';

/** Deletes a supplier. */
export class SupplierDelete extends RestAction<SupplierDelete.Outcome, SupplierDelete> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/suppliers/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<SupplierDelete.Outcome> = Reply.empty();

  // prettier-ignore
  /** The supplier. */
  @path('id', id) id!: number;
}

export namespace SupplierDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
    InUse: SupplierErrors.InUse,
  } as const;
}
