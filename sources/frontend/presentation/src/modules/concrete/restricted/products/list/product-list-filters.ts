/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The product list's filters as values (`ProductListPresenter`): what each gesture of the panel and the grid changes
 * in the concept's state (`ProductsWhere`), the queries of the page and of the facets it asks for, and the signatures
 * that say whether what is in hand still answers it. Pure functions: they return values, the presenter writes them.
 */
import { PRICE_BUCKETS } from 'petshop-shared-api';
import { PAGE_SIZES, type NumberRange, type PageSize } from '../../../../../domain/index';
import { clampPrice, sameSort, sortOfGrid, type GridQuery } from '../catalog-format';
import type { ProductsWhere } from '../products.presenter';
import { PRODUCT_SORT_FIELDS } from '../products-table';
import type { ProductFilters } from '../products.query';
import { bucketRange } from './product-facets';
import type { TagOption } from './product-list.scope';

/** A change of the list's state. */
export type WhereChange = Partial<ProductsWhere>;

/** The tags with `tag` toggled (twelve at most). */
export function tagsToggled(tags: readonly string[], tag: string): string[] {
  return tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag].slice(0, 12);
}

/** The price filter of a range typed (clamped); `undefined`: the same as `current`, nothing changes. */
export function priceChange(range: NumberRange | undefined, current: NumberRange | undefined): WhereChange | undefined {
  const price = clampPrice(range);
  return price?.min === current?.min && price?.max === current?.max ? undefined : { price };
}

/**
 * The range the price bucket `index` picks: its own, or none when it is the one chosen (the chosen bucket again: no
 * price filter); `undefined` for no such bucket.
 */
export function bucketPick(index: number, current: NumberRange | undefined): { range: NumberRange | undefined } | undefined {
  const bucket = PRICE_BUCKETS[index];
  if (!bucket) return undefined;
  const range = bucketRange(bucket);
  return { range: current?.min === range.min && current?.max === range.max ? undefined : range };
}

/** The change that removes a chip of the active filters (`search`, `name`, `sku`, `category`, `price`, `stock`, `tag:<tag>`). */
export function filterRemoved(id: string, where: ProductsWhere): WhereChange | undefined {
  if (id === 'search') return { search: undefined };
  if (id === 'name') return { name: undefined };
  if (id === 'sku') return { sku: undefined };
  if (id === 'category') return { category: undefined };
  if (id === 'price') return { price: undefined };
  if (id === 'stock') return { stock: undefined };
  if (id.startsWith('tag:')) return { tags: where.tags.filter((tag) => tag !== id.slice(4)) };
  return undefined;
}

/**
 * What the search box applies: the words typed (Enter), or a suggestion's exact name or SKU — one of them, the others
 * off (the box shows one search).
 */
export interface BoxSearch {
  search: string | undefined;
  name: string | undefined;
  sku: string | undefined;
}

/** The box's search shown in the box: the words, or the exact name or SKU chosen. */
export function boxTextOf(where: Pick<ProductsWhere, 'search' | 'name' | 'sku'>): string | undefined {
  return where.search ?? where.name ?? where.sku;
}

/** Every filter off. */
export function filtersCleared(): WhereChange {
  return { search: undefined, name: undefined, sku: undefined, category: undefined, tags: [], price: undefined, stock: undefined };
}

/**
 * The grid's request: the order and the size change to the first page; otherwise, the requested page counts.
 * `undefined`: what the grid already shows.
 */
export function gridChange(query: GridQuery, where: ProductsWhere): WhereChange | undefined {
  const sort = sortOfGrid(query.sorting, PRODUCT_SORT_FIELDS);
  const size: PageSize = (PAGE_SIZES as readonly number[]).includes(query.pageSize) ? (query.pageSize as PageSize) : where.size;
  const page = !sameSort(sort, where.sort) || size !== where.size ? 1 : Math.max(1, query.pageIndex + 1);
  if (page === where.page && size === where.size && sameSort(sort, where.sort)) return undefined;
  return { sort, size, page };
}

/** The filters of the list's facets in the unit (no page, size or order). */
export function facetFiltersOf(where: ProductsWhere, unitId: number | undefined): Omit<ProductFilters, 'page' | 'size' | 'sort'> {
  // prettier-ignore
  return {
    search:   where.search,
    name:     where.name,
    sku:      where.sku,
    category: where.category,
    tags:     where.tags,
    price:    where.price,
    stock:    where.stock,
    unitId,
  };
}

/** The filters of the list's page in the unit (the page from 0). */
export function pageFiltersOf(where: ProductsWhere, unitId: number | undefined): ProductFilters {
  return { ...facetFiltersOf(where, unitId), page: where.page - 1, size: where.size, sort: where.sort };
}

/** The query signature (filters, order, page and unit). */
export function listSignature(where: ProductsWhere, unitId: number | undefined): string {
  return JSON.stringify([where, unitId]);
}

/** What the facets depend on: the filters and the unit (not the page, the size or the order). */
export function facetsSignature(where: ProductsWhere, unitId: number | undefined): string {
  const { search, name, sku, category, tags, price, stock } = where;
  return JSON.stringify([search, name, sku, category, tags, price, stock, unitId]);
}

/** The cloud with the chosen tags marked; `undefined`: already so (a new list only if it changed). */
export function tagsMarked(tags: readonly TagOption[], selected: readonly string[]): TagOption[] | undefined {
  if (tags.every((t) => t.selected === selected.includes(t.tag))) return undefined;
  return tags.map((t) => ({ ...t, selected: selected.includes(t.tag) }));
}
