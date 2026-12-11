/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { StockLevel } from './stock_level';

export class StockLevelCriteria extends PetshopCriteria<StockLevel> {
  readonly #productId = this.comparable<number>('productId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #quantity = this.comparable<number>('quantity');
  productId() {
    return this.#productId;
  }
  unitId() {
    return this.#unitId;
  }
  quantity() {
    return this.#quantity;
  }
}
