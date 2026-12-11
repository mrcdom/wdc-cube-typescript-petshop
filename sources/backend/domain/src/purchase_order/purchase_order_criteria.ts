/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class PurchaseOrderCriteria extends PetshopCriteria {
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
