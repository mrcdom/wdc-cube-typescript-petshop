/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /suppliers/:id/purchase-orders/:orderId` — changes the items (only in a draft) and/or the status (only forward;
 * "received" posts the inflow into the unit's stock). Managers only. Returns the saved order.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { StockErrors } from '../stock/stock_types';
import { SupplierErrors, type OrderItemDraft, type OrderStatus, type PurchaseOrder } from './supplier_types';

/** Changes a purchase order. */
export class PurchaseOrderUpdate extends RestAction<PurchaseOrderUpdate.Outcome, PurchaseOrderUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/suppliers/:id/purchase-orders/:orderId' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<PurchaseOrderUpdate.Outcome> = Reply.body('order');

  // prettier-ignore
  /** The supplier. */
  @path('id', id)      supplier!: number;
  // prettier-ignore
  /** The order. */
  @path('orderId', id) order!: number;
  // prettier-ignore
  /** The changes: the new status, the items (only in a draft). */
  @body(object)        fields!: PurchaseOrderUpdate.Fields;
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
