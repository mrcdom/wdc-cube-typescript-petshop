/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list's filters as the repository's criteria, shared by the list (`ProductQuery`), its facets
 * (`ProductFacetsGet`) and the search box's suggestions (`ProductSuggest`): the category and its descendants, every
 * tag, the price range, the stock status of the unit or of every unit (`alert`: low or zero), active, supplier, the
 * search words and the exact name (as it reads in the request's language) or SKU — a suggestion chosen, compared as
 * stored (accents and case kept), so the list holds the suggestion's count. An absent filter adds nothing.
 */
import type { MoneyRange, StockFilter } from 'petshop-shared-api';
import { ProductCriteria } from 'petshop-backend-domain';
import { descendantsIn } from '../shared-data';

/** The category tree, by key (`readCategoryTree`). */
type CategoryTree = ReadonlyMap<number, { name: string; parentId: number | null }>;

/** The filters of the product list, as the actions carry them. */
export interface ProductListFilters {
  unit?: number | undefined;
  category?: number | undefined;
  tags?: readonly string[];
  price?: MoneyRange | undefined;
  stock?: StockFilter | undefined;
  active?: boolean | undefined;
  supplier?: number | undefined;
  search?: string | undefined;
  /** The exact name, in the request's language. */
  name?: string | undefined;
  /** The exact SKU. */
  sku?: string | undefined;
}

/** The criteria of the filters (the category tree gives the descendants). */
export function productListCriteria(filters: ProductListFilters, tree: CategoryTree): ProductCriteria {
  const { category, price, stock } = filters;
  // prettier-ignore
  return new ProductCriteria()
    .categoryId().in(category === undefined ? undefined : descendantsIn(tree, category))
    .tags().all([...(filters.tags ?? [])])
    .price().between(price?.min, price?.max)
    .stockStatus().eq(stock === 'alert' ? undefined : stock)
    .alert().eq(stock === 'alert' ? true : undefined)
    .active().eq(filters.active)
    .supplierId().eq(filters.supplier)
    .search().words(filters.search)
    .name().eq(filters.name)
    .sku().eq(filters.sku)
    .stockOf(filters.unit);
}
