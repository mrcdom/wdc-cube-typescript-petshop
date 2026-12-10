/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class SaleCriteria extends PetshopCriteria {
  readonly #saleId = this.comparable<number>('saleId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #cashId = this.comparable<number>('cashId');
  readonly #sellerId = this.comparable<number>('sellerId');
  readonly #customerId = this.comparable<number>('customerId');
  readonly #status = this.comparable<string>('status');
  readonly #at = this.comparable<string>('at');
  saleId() {
    return this.#saleId;
  }
  unitId() {
    return this.#unitId;
  }
  cashId() {
    return this.#cashId;
  }
  sellerId() {
    return this.#sellerId;
  }
  customerId() {
    return this.#customerId;
  }
  status() {
    return this.#status;
  }
  at() {
    return this.#at;
  }
}
