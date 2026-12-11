/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /suppliers/:id/purchase-orders` — creates a draft order for one of the user's units, with the supplier's
 * products (without a cost, the product's applies). Managers only. 201 with the order.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { SupplierErrors, type OrderItemDraft, type PurchaseOrder } from './supplier_types';

/** Creates a purchase order. */
export class PurchaseOrderCreate extends RestAction<PurchaseOrderCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/suppliers/:id/purchase-orders' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The supplier. */
  supplier(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** All the fields (replaces the body). */
  fields(fields: PurchaseOrderCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** The receiving unit (one of the user's). */
  unitId(unitId: number): this {
    return this.bodyField('unitId', unitId);
  }

  /** The items. */
  items(items: readonly OrderItemDraft[]): this {
    return this.bodyField('items', [...items]);
  }

  protected override decode(reply: RestReply): PurchaseOrderCreate.Outcome {
    return this.decoded(reply, { order: reply.body as PurchaseOrder });
  }

  override encode(outcome: PurchaseOrderCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.order };
  }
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
