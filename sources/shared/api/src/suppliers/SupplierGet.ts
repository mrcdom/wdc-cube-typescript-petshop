/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id` — a supplier. Nonexistent: `SupplierErrors.NotFound` (404).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { SupplierErrors, type SupplierRow } from './supplier_types';

/** A supplier. */
export class SupplierGet extends RestAction<SupplierGet.Outcome, SupplierGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/suppliers/:id' };
  static override readonly reply: Reply<SupplierGet.Outcome> = Reply.body('supplier');

  // prettier-ignore
  /** The supplier. */
  @path('id', id) id!: number;
}

export namespace SupplierGet {
  export interface Outcome extends RestOutcome {
    supplier: SupplierRow;
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
  } as const;
}
