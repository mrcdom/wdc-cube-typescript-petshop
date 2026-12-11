/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /stock/counts` — applies the inventory count in one of the user's units: adjusts whatever differs
 * (one adjustment movement per product). Managers only. Returns how many were adjusted.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors } from './stock_types';

/** Applies the inventory count. */
export class InventoryCreate extends RestAction<InventoryCreate.Outcome, InventoryCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/stock/counts' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<InventoryCreate.Outcome> = Reply.fields('adjusted');

  // prettier-ignore
  /** The unit (one of the user's) and the counted quantities. */
  @body(object) fields!: InventoryCreate.Fields;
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
