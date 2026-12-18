/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Counted, DistinctValues, DistinctValuesOptions, DistinctValuesRepository } from 'wdc-persistence-domain';
import type { CountEachRepository } from '../count_each';
import type { Product } from './product';
import type { ProductCriteria } from './product_criteria';
import type { ProductPanel, ProductPanelAsk } from './product_panel';

/**
 * The fields of the products' domains (`ProductListRepository.distinctValues`): the category's id, each tag of the
 * list, the name (in the request's language) and the SKU — those by a text too.
 */
export const PRODUCT_DISTINCT_FIELDS = ['categoryId', 'tags', 'name', 'sku'] as const;

/** A field of the products' domains. */
export type ProductDistinctField = (typeof PRODUCT_DISTINCT_FIELDS)[number];

/**
 * The products as the list reads them (`PetshopRepo.productList`): the reads of `ProductRepository` the list and the
 * point of sale make, with the same criteria (`ProductCriteria`: the filters, the stock of a unit or of every unit, the
 * search words, the `PRODUCT_ORDER_FIELDS` order) and the same answers. Answered by the search index when the backend
 * has a search side, by the SQL repository otherwise.
 *
 * The projection holds the row's fields: the record's (`id`, `sku`, `ean`, `name`, `line`, `category.id`, `tags`,
 * `price`, `cost`, `supplier.id`, `active`), the supplier's name and the derived `stock` and `minimum`.
 *
 * The domains of the list's panel and search box (`distinctValues`): the values of a {@link PRODUCT_DISTINCT_FIELDS}
 * field with their counts — a product counted once per value it holds (a tag of its list) — in the order and by the
 * rules of `DistinctValuesRule`, every backend the same; another field is refused (`InvalidRequestException`). The
 * panel's counts of each stock status and price bucket: `countEach`. The panel's reads that share one criteria:
 * `panelOf`.
 */
export interface ProductListRepository extends DistinctValuesRepository<ProductCriteria>, CountEachRepository<ProductCriteria> {
  count(criteria: ProductCriteria): Promise<number>;
  fetch(criteria: ProductCriteria, offset?: number, limit?: number): Promise<Product[]>;
  /** The slice and the total of the criteria in one read. */
  fetchAndCount(criteria: ProductCriteria, offset?: number, limit?: number): Promise<Counted<Product>>;
  /** The values of a {@link ProductDistinctField} under the criteria, with their counts. */
  distinctValues(field: string, criteria: ProductCriteria | null | undefined, options: DistinctValuesOptions): Promise<DistinctValues>;
  /**
   * The values of some fields and the count of each case under one criteria, the answers of `distinctValues` and
   * `countEach`, read together where the backend can: the index reads the criteria's documents once for all of them
   * (one search, the cases grouped by `stockStatus` of every unit among its aggregates); SQL reads each one apart.
   */
  panelOf<F extends ProductDistinctField, K extends string>(criteria: ProductCriteria, ask: ProductPanelAsk<F, K>): Promise<ProductPanel<F, K>>;
}
