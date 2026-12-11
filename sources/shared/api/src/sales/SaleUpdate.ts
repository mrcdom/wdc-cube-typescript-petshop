/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /sales/:id` — replaces the items and/or the customer of the draft (the item list goes whole), or cancels the sale
 * (`status: 'cancelled'`: a discarded draft, or a paid sale refunded by the manager). Returns the sale.
 *
 *   const { sale } = await new SaleUpdate().id(7).items(items).run(session);
 *   await new SaleUpdate().id(7).cancel().run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SaleDetail, type SaleItemInput } from './sale_types';

/** Replaces the items and/or the customer of the draft. */
export class SaleUpdate extends RestAction<SaleUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/sales/:id' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];

  /** The sale. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The items (the whole list). */
  items(items: readonly SaleItemInput[]): this {
    return this.bodyField('items', items);
  }

  /** The customer (`null`: removes the customer). */
  customer(customerId: number | null): this {
    return this.bodyField('customerId', customerId);
  }

  /** Cancels (or refunds) the sale. */
  cancel(): this {
    return this.bodyField('status', 'cancelled');
  }

  /** The whole body; replaces the body. */
  changes(changes: SaleUpdate.Fields): this {
    this.body = changes;
    return this;
  }

  protected override decode(reply: RestReply): SaleUpdate.Outcome {
    return this.decoded(reply, { sale: reply.body as SaleDetail });
  }

  override encode(outcome: SaleUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.sale };
  }
}

export namespace SaleUpdate {
  /** The request body (absent fields stay as they are). */
  export interface Fields {
    items?: readonly SaleItemInput[] | undefined;
    customerId?: number | null | undefined;
    status?: 'cancelled' | undefined;
  }

  export interface Outcome extends RestOutcome {
    /** The sale, with the items. */
    sale: SaleDetail;
  }

  export const Errors = {
    NotFound: SaleErrors.NotFound,
    AlreadyCancelled: SaleErrors.AlreadyCancelled,
    CancelManagerOnly: SaleErrors.CancelManagerOnly,
    DraftOnly: SaleErrors.DraftOnly,
    CustomerMissing: SaleErrors.CustomerMissing,
    ProductMissing: SaleErrors.ProductMissing,
    ServiceMissing: SaleErrors.ServiceMissing,
    DiscountTooHigh: SaleErrors.DiscountTooHigh,
    Invalid: SaleErrors.Invalid,
  } as const;
}
