/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /sales` — opens a draft (the POS cart) in one of the user's units. 201 with the sale.
 *
 *   const { sale } = await new SaleCreate().unit(1).customer(null).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SaleDetail } from './sale_types';

/** Opens a draft. */
export class SaleCreate extends RestAction<SaleCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/sales' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** The unit. */
  unit(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** The customer (`null`: no customer). */
  customer(customerId: number | null): this {
    return this.bodyField('customerId', customerId);
  }

  /** The whole body; replaces the body. */
  fields(fields: SaleCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): SaleCreate.Outcome {
    return this.decoded(reply, { sale: reply.body as SaleDetail });
  }

  override encode(outcome: SaleCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.sale };
  }
}

export namespace SaleCreate {
  /** The request body. */
  export interface Fields {
    unitId: number;
    customerId?: number | null | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** The sale, with the items. */
    sale: SaleDetail;
  }

  export const Errors = { CustomerMissing: SaleErrors.CustomerMissing, Invalid: SaleErrors.Invalid } as const;
}
