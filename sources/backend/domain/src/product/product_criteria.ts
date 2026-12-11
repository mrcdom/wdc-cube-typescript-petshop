/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { StockStatus } from 'petshop-shared-api';
import { ContainsAllCriterion } from '../contains_all_criterion';
import { PetshopCriteria } from '../petshop_criteria';
import { WordsCriterion } from '../words_criterion';
import type { Product } from './product';

/**
 * The products' criteria. The stock ones (`stockStatus`, `alert`, the ordering by `stock` and the derived `stock` and
 * `minimum` fields) read the levels of the unit given by `stockOf(unitId)` (none: of every unit).
 */
export class ProductCriteria extends PetshopCriteria<Product> {
  /**
   * The unit whose stock levels the stock criteria, the ordering by `stock` and the derived `stock` and `minimum`
   * fields sum (`stockOf(unitId)`); absent: every unit.
   */
  stockUnitId?: number | undefined;
  readonly #productId = this.comparable<number>('productId');
  readonly #categoryId = this.comparable<number>('categoryId');
  readonly #supplierId = this.comparable<number>('supplierId');
  readonly #sku = this.text('sku');
  readonly #ean = this.text('ean');
  readonly #name = this.text('name');
  readonly #active = this.comparable<boolean>('active');
  readonly #price = this.comparable<number>('price');
  readonly #tags = this.own(new ContainsAllCriterion<this, string>(this, 'tags'));
  readonly #search = this.own(new WordsCriterion<this>(this, 'search'));
  readonly #stockStatus = this.comparable<StockStatus>('stockStatus');
  readonly #alert = this.comparable<boolean>('alert');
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
  /** The price, in cents. */
  price() {
    return this.#price;
  }
  /** The tags the product has (`all(tags)`: every one of them). */
  tags() {
    return this.#tags;
  }
  /**
   * Every word appears in the name (in the request's language), the SKU, the EAN or the category's name (in the
   * language), accent- and case-insensitive (`words(text)`).
   */
  search() {
    return this.#search;
  }
  /** Derived: the stock's status (`ok`, `low`, `out_of_stock`: the rule of the stock levels, over the sums). */
  stockStatus() {
    return this.#stockStatus;
  }
  /** Derived: whether the stock is an alert (out of stock, or below the minimum: the status is not `ok`). */
  alert() {
    return this.#alert;
  }
  /** The unit of the stock sums (`undefined`: every unit). */
  stockOf(unitId: number | undefined): this {
    this.stockUnitId = unitId;
    return this;
  }
}
