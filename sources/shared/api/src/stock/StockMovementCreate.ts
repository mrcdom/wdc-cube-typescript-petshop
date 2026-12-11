/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /stock/movements` — posts a movement (in, out or adjustment; the adjustment may be negative) of a
 * product in one of the user's units. 201 with the stock level as it now stands.
 *
 *   const { level } = await new StockMovementCreate({ fields: { unitId: 1, productId: 7, kind: 'in', quantity: 10 } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from '../catalog/catalog_types';
import { StockErrors, type MovementKind, type StockLevel } from './stock_types';

/** Posts a stock movement. */
export class StockMovementCreate extends RestAction<StockMovementCreate.Outcome, StockMovementCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/stock/movements' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<StockMovementCreate.Outcome> = Reply.body('level');

  // prettier-ignore
  /** The movement: unit (one of the user's), product, kind and quantity. */
  @body(object) fields!: StockMovementCreate.Fields;
}

export namespace StockMovementCreate {
  /** The request body. */
  export type Fields = { unitId: number; productId: number; kind: MovementKind; quantity: number };

  export interface Outcome extends RestOutcome {
    /** The stock level as it now stands. */
    level: StockLevel;
  }

  export const Errors = {
    ProductNotFound: CatalogErrors.ProductNotFound,
    NotFound: StockErrors.NotFound,
    Short: StockErrors.Short,
    QuantityZero: StockErrors.QuantityZero,
    Invalid: StockErrors.Invalid,
  } as const;
}
