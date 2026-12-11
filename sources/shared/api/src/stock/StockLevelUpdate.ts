/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /stock/:productId/:unitId` — changes the minimum, the batch and the expiry of a product's stock level in one of the
 * user's units (absent fields stay as they are). Managers only. Returns the saved stock level.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors, type StockLevel, type StockLevelChanges } from './stock_types';

/** Changes the stock level's minimum, batch and expiry. */
export class StockLevelUpdate extends RestAction<StockLevelUpdate.Outcome, StockLevelUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/stock/:productId/:unitId' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<StockLevelUpdate.Outcome> = Reply.body('level');

  // prettier-ignore
  /** The product. */
  @path('productId', id) product!: number;
  // prettier-ignore
  /** The unit (one of the user's). */
  @path('unitId', id)    unit!: number;
  // prettier-ignore
  /** The changes. */
  @body(object)          fields!: StockLevelUpdate.Fields;
}

export namespace StockLevelUpdate {
  /** The request body. */
  export type Fields = StockLevelChanges;

  export interface Outcome extends RestOutcome {
    level: StockLevel;
  }

  export const Errors = {
    NotFound: StockErrors.NotFound,
    Invalid: StockErrors.Invalid,
  } as const;
}
