/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { PurchaseOrder } from './purchase_order';

/** The provisioned orderings (`withOrderBy`); each breaks ties by the key. */
export const PurchaseOrderOrderBy = {
  /** Most recent first (the supplier's orders). */
  MOST_RECENT_FIRST: 'MOST_RECENT_FIRST',
} as const;

export class PurchaseOrderCriteria extends PetshopCriteria<PurchaseOrder> {
  readonly #orderId = this.comparable<number>('orderId');
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #status = this.comparable<string>('status');
  readonly #createdAt = this.comparable<string>('createdAt');
  orderId() {
    return this.#orderId;
  }
  supplierId() {
    return this.#supplierId;
  }
  unitId() {
    return this.#unitId;
  }
  status() {
    return this.#status;
  }
  createdAt() {
    return this.#createdAt;
  }
}
