/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The facets of the product list as the panel shows them: the server counts each category's own products, the tree
 * shows each one with its descendants'; the cloud, each tag's; the price buckets become quick picks. Pure functions,
 * tested without the screen.
 */
import { t } from '../../../../../i18n/i18n';
import { formatMoney, type NumberRange } from '../../../../../domain/index';
import type { PriceBucket, ProductFacets } from 'petshop-shared-api';
import type { CategoryRow, TagRow } from '../products.types';
import type { CategoryOption, TagOption } from './product-list.scope';

/** A category, its parent and its own products. */
export interface CategoryCount {
  id: number;
  parentId: number | null;
}

/**
 * Each category's products with its descendants', from each one's own (`own`: a category absent has none). A cycle
 * in the tree counts a category once on each path, never forever.
 */
export function countsWithDescendants(categories: readonly CategoryCount[], own: ReadonlyMap<number, number>): Map<number, number> {
  const parentOf = new Map(categories.map((c) => [c.id, c.parentId]));
  const totals = new Map<number, number>(categories.map((c) => [c.id, 0]));
  for (const [id, count] of own) {
    const seen = new Set<number>();
    for (let at: number | null | undefined = id; at != null && !seen.has(at); at = parentOf.get(at)) {
      seen.add(at);
      if (totals.has(at)) totals.set(at, totals.get(at)! + count);
    }
  }
  return totals;
}

/**
 * The tree's categories with their counts: each one with its descendants' under the other filters (the facets), or,
 * before them, the catalog's (`productCount`).
 */
export function categoryOptionsOf(categories: readonly CategoryRow[], facets: ProductFacets | undefined): CategoryOption[] {
  const counts = facets && countsWithDescendants(categories, new Map(facets.categories.map((c) => [c.id, c.count])));
  return categories.map((c) => ({ id: c.id, parentId: c.parentId, name: c.name, count: counts ? (counts.get(c.id) ?? 0) : c.productCount }));
}

/**
 * The cloud's tags with their counts: under the other filters (the facets; a tag absent has none), or, before them,
 * the catalog's; the chosen ones marked.
 */
export function tagOptionsOf(tags: readonly TagRow[], facets: ProductFacets | undefined, selected: readonly string[]): TagOption[] {
  const counts = facets && new Map(facets.tags.map((t) => [t.tag, t.count]));
  return tags.map((tag) => {
    const count = counts ? (counts.get(tag.tag) ?? 0) : tag.count;
    return { tag: tag.tag, label: tag.label, count, selected: selected.includes(tag.tag), empty: count === 0 };
  });
}

/** A price bucket as a quick pick of the panel. */
export interface PriceBucketOption {
  /** Position in the contract's `PRICE_BUCKETS`. */
  index: number;
  /** In reais (the filter's unit). */
  range: NumberRange;
  /** "Até R$ 19,99", "R$ 20,00 a R$ 49,99". */
  label: string;
  /** Products in the bucket under the other filters; `undefined` before the first facets. */
  count: number | undefined;
  /** The bucket is the price filter. */
  selected: boolean;
}

/** The bucket's range in reais. */
export function bucketRange(bucket: PriceBucket): NumberRange {
  return { min: bucket.min / 100, max: bucket.max / 100 };
}

/** The buckets as quick picks, with the facets' counts (when known) and the chosen price marked. */
export function priceBucketOptions(buckets: readonly PriceBucket[], facets: ProductFacets | undefined, price: NumberRange | undefined): PriceBucketOption[] {
  return buckets.map((bucket, index) => {
    const range = bucketRange(bucket);
    return {
      index,
      range,
      label:
        bucket.min === 0
          ? t('products.list.priceUpTo', { max: formatMoney(bucket.max) })
          : t('format.range', { min: formatMoney(bucket.min), max: formatMoney(bucket.max) }),
      count: facets?.prices[index]?.count,
      selected: price !== undefined && price.min === range.min && price.max === range.max,
    };
  });
}
