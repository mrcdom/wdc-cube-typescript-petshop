/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The products' texts in memory as SQL stores them next to the columns (`name_sort`, `name_search`...): the sort keys
 * of the name, the SKU, the category's and the supplier's names, and the search text (name, SKU, EAN), in the query's
 * language. Cached per stored row and language: a write replaces the row, so a cached value never outlives it.
 */
import type { Locale } from 'petshop-backend-domain';
import type { MemoryQueryContext } from 'wdc-persistence-memory';
import { searchTextOf, sortKeyOf } from '../base/collation_cache';
import { MemoryRepositoryBase } from '../base/memory_repository_base';
import type { StoredRow } from '../tables';

type ProductRow = StoredRow<'products'>;
type CategoryRow = StoredRow<'categories'>;
const { translated } = MemoryRepositoryBase;

/** A value of a row in a language, computed once per stored row. */
function perRow<R extends object, V>(compute: (row: R, ctx: MemoryQueryContext) => V): (row: R, ctx: MemoryQueryContext) => V {
  const cache = new WeakMap<R, Map<Locale, V>>();
  return (row, ctx) => {
    let byLocale = cache.get(row);
    if (!byLocale) cache.set(row, (byLocale = new Map()));
    const { locale } = ctx.ambient;
    if (byLocale.has(locale)) return byLocale.get(locale)!;
    const value = compute(row, ctx);
    byLocale.set(locale, value);
    return value;
  };
}

/** The sort key of the product's name, in the language. */
export const nameSortOf = perRow((r: ProductRow, ctx) => sortKeyOf(translated(r, 'name', ctx)));

/** The sort key of the product's SKU. */
export const skuSortOf = perRow((r: ProductRow) => sortKeyOf(r.sku));

/** The sort key of a category's name, in the language. */
export const categorySortOf = perRow((c: CategoryRow, ctx) => sortKeyOf(translated(c, 'name', ctx)));

/** The search texts of the product's name (in the language), SKU and EAN, one per line (no word holds a line break). */
export const productSearchOf = perRow((r: ProductRow, ctx) =>
  [searchTextOf(translated(r, 'name', ctx)), searchTextOf(r.sku), searchTextOf(r.ean)].filter((text) => text != null).join('\n'),
);

/** The search text of a category's name, in the language (`''` for an empty name). */
export const categorySearchOf = perRow((c: CategoryRow, ctx) => searchTextOf(translated(c, 'name', ctx)) ?? '');
