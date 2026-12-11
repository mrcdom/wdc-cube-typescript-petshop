/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/** Color of a difference (surplus, shortage or nothing). */
export function differenceClass(cents: number | null): string | undefined {
  if (cents === null || cents === 0) return undefined;
  return cents < 0 ? 'cash-minus' : 'cash-plus';
}
