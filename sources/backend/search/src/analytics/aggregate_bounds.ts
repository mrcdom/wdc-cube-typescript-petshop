/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the aggregates over the index share (`SearchAnalytics`, `VisitIndexAggregates`): the bounds of the keys whose
 * values are few (`groupsPerKey`: read by `terms` nested under the date's `date_histogram`; a key past its bound is read
 * again by the composite aggregation, so the answer stays exact), and the number of an aggregate's row.
 */
import type { AggregateValue } from 'wdc-persistence-domain';

/** The most groups of the keys with few values (a key past its bound is read again by the composite aggregation). */
// prettier-ignore
export const BOUNDS = {
  unitId:         64,
  sellerId:       512,
  method:         16,
  firstServiceId: 256,
  categoryId:     128,
  breedId:        1024,
  // past the catalog's 5 000 products: read by `terms` per unit (by partitions, when the buckets pass a response's)
  productId:      8192,
} as const;

/** A number of an aggregate's row (a count, a sum, a key); a null sum is 0. */
export function num(value: AggregateValue | undefined): number {
  return value == null ? 0 : Number(value);
}
