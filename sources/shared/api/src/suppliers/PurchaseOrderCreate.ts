/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers/:id/purchase-orders` — creates a draft order for one of the user's units, with the supplier's
 * products (without a cost, the product's applies). Managers only. 201 with the order.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type OrderItemDraft, type PurchaseOrder } from './supplier_types';

/** Creates a purchase order. */
export class PurchaseOrderCreate extends RestAction<PurchaseOrderCreate.Outcome, PurchaseOrderCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/suppliers/:id/purchase-orders' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<PurchaseOrderCreate.Outcome> = Reply.body('order');

  // prettier-ignore
  /** The supplier. */
  @path('id', id) supplier!: number;
  // prettier-ignore
  /** The receiving unit (one of the user's) and the items. */
  @body(object)   fields!: PurchaseOrderCreate.Fields;
}

export namespace PurchaseOrderCreate {
  /** The request body. */
  export type Fields = { unitId: number; items: OrderItemDraft[] };

  export interface Outcome extends RestOutcome {
    order: PurchaseOrder;
  }

  export const Errors = {
    NotFound: SupplierErrors.NotFound,
    Invalid: SupplierErrors.Invalid,
    ProductMissing: SupplierErrors.ProductMissing,
    ProductNotOfSupplier: SupplierErrors.ProductNotOfSupplier,
  } as const;
}
