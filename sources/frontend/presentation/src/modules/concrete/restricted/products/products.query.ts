/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list query as the presentation keeps it (filters, page, order) and the action that takes it to the
 * server (`ProductQuery`), its facets (`ProductFacetsGet`) and the search box's suggestions (`ProductSuggest`). Used
 * by the list, the product picker and whoever else lists products.
 */
import { ProductFacetsGet, ProductQuery, ProductSuggest, type PageSize } from 'petshop-shared-api';
import type { NumberRange, SortTerm } from '../../../../domain/index';
import type { StockFilter } from './catalog-format';

/** Filters, page and order of the product list. */
export interface ProductFilters {
  search?: string | undefined;
  /** The exact name, as it reads in the language (a suggestion chosen). */
  name?: string | undefined;
  /** The exact SKU (a suggestion chosen). */
  sku?: string | undefined;
  category?: number | undefined;
  tags?: readonly string[];
  /** Price range in reais. */
  price?: NumberRange | undefined;
  /** `ok`, `low`, `out_of_stock` or `alert` (low or zeroed). */
  stock?: StockFilter | undefined;
  /** Active only (`true`), inactive only (`false`) or all. */
  active?: boolean | undefined;
  /** Page from 0. */
  page: number;
  size: number;
  sort?: readonly SortTerm[];
  /** Unit of the stock shown; without it, summed across units. */
  unitId?: number | undefined;
  /** Only this supplier's products. */
  supplierId?: number | undefined;
}

/** The price range in cents, as the actions carry it. */
function centsOf(price: NumberRange | undefined): { min: number; max: number } | undefined {
  return price && { min: Math.round(price.min * 100), max: Math.round(price.max * 100) };
}

/** The `GET /products/facets` action for the filters (no order, no page). */
export function productFacetsQuery(filters: Omit<ProductFilters, 'page' | 'size' | 'sort'>): ProductFacetsGet {
  return new ProductFacetsGet({
    search: filters.search,
    name: filters.name,
    sku: filters.sku,
    category: filters.category,
    tags: filters.tags ?? [],
    stock: filters.stock,
    active: filters.active,
    unit: filters.unitId,
    supplier: filters.supplierId,
    price: centsOf(filters.price),
  });
}

/**
 * The `GET /products/suggest` action: the text typed, over the list's other filters (not the box's own: the words, the
 * exact name or SKU a suggestion replaces).
 */
export function productSuggestQuery(text: string, filters: Omit<ProductFilters, 'page' | 'size' | 'sort' | 'search' | 'name' | 'sku'>): ProductSuggest {
  return new ProductSuggest({
    search: text,
    active: filters.active,
    category: filters.category,
    tags: filters.tags ?? [],
    stock: filters.stock,
    unit: filters.unitId,
    supplier: filters.supplierId,
    price: centsOf(filters.price),
  });
}

/** The `GET /products` action for the given filters (the price range goes in cents). */
export function productQuery(filters: ProductFilters): ProductQuery {
  const { price } = filters;
  return new ProductQuery({
    search: filters.search,
    name: filters.name,
    sku: filters.sku,
    category: filters.category,
    tags: filters.tags ?? [],
    stock: filters.stock,
    active: filters.active,
    page: filters.page,
    size: filters.size as PageSize,
    sort: filters.sort ?? [],
    unit: filters.unitId,
    supplier: filters.supplierId,
    price: centsOf(price),
  });
}
