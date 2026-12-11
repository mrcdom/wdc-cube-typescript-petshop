/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { StockMovement } from './stock_movement';

export class StockMovementCriteria extends PetshopCriteria<StockMovement> {
  readonly #movementId = this.comparable<number>('movementId');
  readonly #productId = this.comparable<number>('productId');
  readonly #unitId = this.comparable<number>('unitId');
  readonly #kind = this.comparable<string>('kind');
  readonly #at = this.comparable<string>('at');
  movementId() {
    return this.#movementId;
  }
  productId() {
    return this.#productId;
  }
  unitId() {
    return this.#unitId;
  }
  kind() {
    return this.#kind;
  }
  at() {
    return this.#at;
  }
}
