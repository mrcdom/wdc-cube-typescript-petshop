/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id/purchase-orders` — the supplier's purchase orders, from the newest to the oldest, with the names
 * of the products and the total.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { SupplierErrors, type OrderRow } from './supplier_types';

/** A supplier's orders. */
export class PurchaseOrderQuery extends RestAction<PurchaseOrderQuery.Outcome, PurchaseOrderQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/suppliers/:id/purchase-orders' };
  static override readonly reply: Reply<PurchaseOrderQuery.Outcome> = Reply.body('orders');

  // prettier-ignore
  /** The supplier. */
  @path('id', id) supplier!: number;
}

export namespace PurchaseOrderQuery {
  export interface Outcome extends RestOutcome {
    orders: OrderRow[];
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
  } as const;
}
