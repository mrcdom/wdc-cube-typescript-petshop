/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id` — a supplier. Nonexistent: `SupplierErrors.NotFound` (404).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SupplierErrors, type SupplierRow } from './supplier_types';

/** A supplier. */
export class SupplierGet extends RestAction<SupplierGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/suppliers/:id' };

  /** The supplier. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): SupplierGet.Outcome {
    return this.decoded(reply, { supplier: reply.body as SupplierRow });
  }

  override encode(outcome: SupplierGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.supplier };
  }
}

export namespace SupplierGet {
  export interface Outcome extends RestOutcome {
    supplier: SupplierRow;
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
  } as const;
}
