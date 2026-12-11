/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /suppliers/:id/purchase-orders/:orderId` — changes the items (only in a draft) and/or the status (only forward;
 * "received" posts the inflow into the unit's stock). Managers only. Returns the saved order.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors } from '../stock/stock_types';
import { SupplierErrors, type OrderItemDraft, type OrderStatus, type PurchaseOrder } from './supplier_types';

/** Changes a purchase order. */
export class PurchaseOrderUpdate extends RestAction<PurchaseOrderUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/suppliers/:id/purchase-orders/:orderId' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The supplier. */
  supplier(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The order. */
  order(id: number): this {
    this.pathParams['orderId'] = id;
    return this;
  }

  /** The changes (replaces the body). */
  fields(fields: PurchaseOrderUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  /** The new status. */
  status(status: OrderStatus): this {
    return this.bodyField('status', status);
  }

  /** The items (only in a draft). */
  items(items: readonly OrderItemDraft[]): this {
    return this.bodyField('items', [...items]);
  }

  protected override decode(reply: RestReply): PurchaseOrderUpdate.Outcome {
    return this.decoded(reply, { order: reply.body as PurchaseOrder });
  }

  override encode(outcome: PurchaseOrderUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.order };
  }
}

export namespace PurchaseOrderUpdate {
  /** The request body. */
  export type Fields = { status?: OrderStatus; items?: OrderItemDraft[] };

  export interface Outcome extends RestOutcome {
    order: PurchaseOrder;
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
    OrderNotFound: SupplierErrors.OrderNotFound,
    Invalid: SupplierErrors.Invalid,
    OrderBack: SupplierErrors.OrderBack,
    OrderItems: SupplierErrors.OrderItems,
    ProductMissing: SupplierErrors.ProductMissing,
    ProductNotOfSupplier: SupplierErrors.ProductNotOfSupplier,
    /** Receiving: the product has no stock level in the order's unit. */
    StockNotFound: StockErrors.NotFound,
  } as const;
}
