/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Counted } from 'wdc-persistence-domain';
import type { Product } from './product';
import type { ProductCriteria } from './product_criteria';

/**
 * The products as the list reads them (`PetshopRepo.productList`): the reads of `ProductRepository` the list and the
 * point of sale make, with the same criteria (`ProductCriteria`: the filters, the stock of a unit or of every unit, the
 * search words, the `PRODUCT_ORDER_FIELDS` order) and the same answers. Answered by the search index when the backend
 * has a search side, by the SQL repository otherwise.
 *
 * The projection holds the row's fields: the record's (`id`, `sku`, `ean`, `name`, `line`, `category.id`, `tags`,
 * `price`, `cost`, `supplier.id`, `active`), the supplier's name and the derived `stock` and `minimum`.
 */
export interface ProductListRepository {
  count(criteria: ProductCriteria): Promise<number>;
  fetch(criteria: ProductCriteria, offset?: number, limit?: number): Promise<Product[]>;
  /** The slice and the total of the criteria in one read. */
  fetchAndCount(criteria: ProductCriteria, offset?: number, limit?: number): Promise<Counted<Product>>;
}
