/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /stock/:productId/:unitId` — changes the minimum, the batch and the expiry of a product's stock level in one of the
 * user's units (absent fields stay as they are). Managers only. Returns the saved stock level.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors, type StockLevel, type StockLevelChanges } from './stock_types';

/** Changes the stock level's minimum, batch and expiry. */
export class StockLevelUpdate extends RestAction<StockLevelUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/stock/:productId/:unitId' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The product. */
  product(id: number): this {
    this.pathParams['productId'] = id;
    return this;
  }

  /** The unit (one of the user's). */
  unit(id: number): this {
    this.pathParams['unitId'] = id;
    return this;
  }

  /** The changes (replaces the body). */
  fields(fields: StockLevelUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): StockLevelUpdate.Outcome {
    return this.decoded(reply, { level: reply.body as StockLevel });
  }

  override encode(outcome: StockLevelUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.level };
  }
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
