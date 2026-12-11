/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /stock/movements` — posts a movement (in, out or adjustment; the adjustment may be negative) of a
 * product in one of the user's units. 201 with the stock level as it now stands.
 *
 *   const { level } = await new StockMovementCreate().unitId(1).productId(7).kind('in').quantity(10).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { CatalogErrors } from '../catalog/catalog_types';
import { StockErrors, type MovementKind, type StockLevel } from './stock_types';

/** Posts a stock movement. */
export class StockMovementCreate extends RestAction<StockMovementCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/stock/movements' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** All the fields (replaces the body). */
  fields(fields: StockMovementCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** The unit (one of the user's). */
  unitId(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** The product. */
  productId(productId: number): this {
    return this.bodyField('productId', productId);
  }

  /** In, out or adjustment. */
  kind(kind: MovementKind): this {
    return this.bodyField('kind', kind);
  }

  /** Quantity (in an adjustment, may be negative; never zero). */
  quantity(quantity: number): this {
    return this.bodyField('quantity', quantity);
  }

  protected override decode(reply: RestReply): StockMovementCreate.Outcome {
    return this.decoded(reply, { level: reply.body as StockLevel });
  }

  override encode(outcome: StockMovementCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.level };
  }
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
