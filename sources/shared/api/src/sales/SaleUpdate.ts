/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /sales/:id` — replaces the items and/or the customer of the draft (the item list goes whole), or cancels the sale
 * (`status: 'cancelled'`: a discarded draft, or a paid sale refunded by the manager). Returns the sale.
 *
 *   const { sale } = await new SaleUpdate({ id: 7, fields: { items } }).run(session);
 *   await new SaleUpdate({ id: 7, fields: { status: 'cancelled' } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SaleErrors, type SaleDetail, type SaleItemInput } from './sale_types';

/** Replaces the items and/or the customer of the draft. */
export class SaleUpdate extends RestAction<SaleUpdate.Outcome, SaleUpdate> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/sales/:id' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'cashier'] satisfies Profile[];
  static override readonly reply: Reply<SaleUpdate.Outcome> = Reply.body('sale');

  // prettier-ignore
  /** The sale. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The changes: the items (the whole list), the customer (`null`: none), `status: 'cancelled'`. */
  @body(object)   fields!: SaleUpdate.Fields;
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
