/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { SortTerm } from 'petshop-shared-api';

/**
 * The fields the product repositories sort by (`orderBy`, in the `sort` form: `categoryName:asc,price:desc`), each
 * ascending or descending, always with the tie broken by ascending id, like the core's `sortBy`. The texts sort by
 * their sort keys (`sortKey`: the Portuguese collation, an empty text last); `name` and `categoryName` in the
 * request's language (the category's name), `supplierName` the supplier's, `stock` the sum of the levels (of the
 * criteria's unit, `ProductCriteria.stockOf`).
 */
export const PRODUCT_ORDER_FIELDS = ['id', 'sku', 'name', 'categoryName', 'price', 'cost', 'stock', 'supplierName', 'active'] as const;
export type ProductOrderField = (typeof PRODUCT_ORDER_FIELDS)[number];

/** The product ordering as text (`orderBy`). */
export function productOrderBy(terms: readonly SortTerm[]): string {
  return terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',');
}

/** The terms of a product `orderBy`; an unknown field is an error. */
export function productOrderTerms(orderBy: string): { field: ProductOrderField; desc: boolean }[] {
  return orderBy.split(',').map((part) => {
    const [field, direction] = part.split(':');
    if (!(PRODUCT_ORDER_FIELDS as readonly string[]).includes(field ?? '') || (direction !== 'asc' && direction !== 'desc')) {
      throw new Error(`products: unknown order: ${orderBy}`);
    }
    return { field: field as ProductOrderField, desc: direction === 'desc' };
  });
}
