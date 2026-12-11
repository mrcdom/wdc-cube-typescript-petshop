/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list query as the presentation keeps it (filters, page, order) and the action that takes it to the
 * server (`ProductQuery`). Used by the list, the product picker and whoever else lists products.
 */
import { ProductQuery, type PageSize } from 'petshop-shared-api';
import type { NumberRange, SortTerm } from '../../../../domain/index';
import type { StockFilter } from './catalog-format';

/** Filters, page and order of the product list. */
export interface ProductFilters {
  search?: string | undefined;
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

/** The `GET /products` action for the given filters (the price range goes in cents). */
export function productQuery(filters: ProductFilters): ProductQuery {
  const { price } = filters;
  return new ProductQuery({
    search: filters.search,
    category: filters.category,
    tags: filters.tags ?? [],
    stock: filters.stock,
    active: filters.active,
    page: filters.page,
    size: filters.size as PageSize,
    sort: filters.sort ?? [],
    unit: filters.unitId,
    supplier: filters.supplierId,
    price: price && { min: Math.round(price.min * 100), max: Math.round(price.max * 100) },
  });
}
