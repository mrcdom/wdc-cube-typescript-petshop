/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';

export class StockLevelCriteria extends PetshopCriteria {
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
