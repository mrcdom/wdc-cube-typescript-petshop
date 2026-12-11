/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PetshopCriteria } from '../petshop_criteria';
import type { Product } from './product';

export class ProductCriteria extends PetshopCriteria<Product> {
  readonly #productId = this.comparable<number>('productId');
  readonly #categoryId = this.comparable<number>('categoryId');
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #sku = this.text('sku');
  readonly #ean = this.text('ean');
  readonly #name = this.text('name');
  readonly #active = this.comparable<boolean>('active');
  productId() {
    return this.#productId;
  }
  categoryId() {
    return this.#categoryId;
  }
  supplierId() {
    return this.#supplierId;
  }
  sku() {
    return this.#sku;
  }
  ean() {
    return this.#ean;
  }
  name() {
    return this.#name;
  }
  active() {
    return this.#active;
  }
}
