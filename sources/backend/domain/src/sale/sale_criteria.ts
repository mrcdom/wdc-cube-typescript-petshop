/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { PaymentMethod } from 'petshop-shared-api';
import { PetshopCriteria } from '../petshop_criteria';
import { WordsCriterion } from '../words_criterion';
import type { Sale } from './sale';

/** The provisioned orderings (`withOrderBy`); each breaks ties by the key. */
export const SaleOrderBy = {
  /** Most recent first (`at` descending; the customer's history). */
  MOST_RECENT_FIRST: 'MOST_RECENT_FIRST',
} as const;

export class SaleCriteria extends PetshopCriteria<Sale> {
  readonly #saleId = this.comparable<number>('saleId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #cashId = this.comparable<number>('cashId');
  readonly #sellerId = this.comparable<number>('sellerId');
  readonly #customerId = this.comparable<number>('customerId');
  readonly #status = this.comparable<string>('status');
  readonly #at = this.comparable<string>('at');
  readonly #productId = this.comparable<number>('productId');
  readonly #paymentMethod = this.comparable<PaymentMethod>('paymentMethod');
  readonly #search = this.own(new WordsCriterion<this>(this, 'search'));
  /**
   * Every word appears in the sale's number, the customer's name or the seller's name, accent- and case-insensitive
   * (`words(text)`).
   */
  search() {
    return this.#search;
  }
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
  /** Sales with an item of the product (`sale_items`, kind `product`). */
  productId() {
    return this.#productId;
  }
  /** Sales with a payment of the method (`sale_payments`). */
  paymentMethod() {
    return this.#paymentMethod;
  }
}
