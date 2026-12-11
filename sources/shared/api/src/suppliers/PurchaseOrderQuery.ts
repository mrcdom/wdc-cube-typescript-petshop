/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /suppliers/:id/purchase-orders` — the supplier's purchase orders, from the newest to the oldest, with the names
 * of the products and the total.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SupplierErrors, type OrderRow } from './supplier_types';

/** A supplier's orders. */
export class PurchaseOrderQuery extends RestAction<PurchaseOrderQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/suppliers/:id/purchase-orders' };

  /** The supplier. */
  supplier(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): PurchaseOrderQuery.Outcome {
    return this.decoded(reply, { orders: reply.body as OrderRow[] });
  }

  override encode(outcome: PurchaseOrderQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.orders };
  }
}

export namespace PurchaseOrderQuery {
  export interface Outcome extends RestOutcome {
    orders: OrderRow[];
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
  } as const;
}
