/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /stock/counts` — applies the inventory count in one of the user's units: adjusts whatever differs
 * (one adjustment movement per product). Managers only. Returns how many were adjusted.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors } from './stock_types';

/** Applies the inventory count. */
export class InventoryCreate extends RestAction<InventoryCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/stock/counts' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** All the fields (replaces the body). */
  fields(fields: InventoryCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** The unit (one of the user's). */
  unitId(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** The counted quantities. */
  counts(counts: readonly { productId: number; quantity: number }[]): this {
    return this.bodyField('counts', [...counts]);
  }

  protected override decode(reply: RestReply): InventoryCreate.Outcome {
    return this.decoded(reply, { adjusted: (reply.body as { adjusted: number }).adjusted });
  }

  override encode(outcome: InventoryCreate.Outcome): RestResponse {
    return { status: outcome.status, body: { adjusted: outcome.adjusted } };
  }
}

export namespace InventoryCreate {
  /** The request body. */
  export type Fields = { unitId: number; counts: { productId: number; quantity: number }[] };

  export interface Outcome extends RestOutcome {
    /** How many products were adjusted. */
    adjusted: number;
  }

  export const Errors = {
    NoStock: StockErrors.NoStock,
    Short: StockErrors.Short,
    Invalid: StockErrors.Invalid,
  } as const;
}
