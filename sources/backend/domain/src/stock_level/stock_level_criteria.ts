/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { StockLevel } from './stock_level';

export class StockLevelCriteria extends PetshopCriteria<StockLevel> {
  readonly #productId = this.comparable<number>('productId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #quantity = this.comparable<number>('quantity');
  readonly #expires = this.comparable<string>('expires');
  readonly #alert = this.comparable<boolean>('alert');
  readonly #categoryId = this.comparable<number>('categoryId');
  productId() {
    return this.#productId;
  }
  unitId() {
    return this.#unitId;
  }
  quantity() {
    return this.#quantity;
  }
  /** The expiry (`YYYY-MM-DD`); a level without one matches no comparison but `isNull`. */
  expires() {
    return this.#expires;
  }
  /** Derived: whether the level is an alert (out of stock, or below its minimum: the status is not `ok`). */
  alert() {
    return this.#alert;
  }
  /** The product's category (not the descendants: the caller passes the ids it wants). */
  categoryId() {
    return this.#categoryId;
  }
}
