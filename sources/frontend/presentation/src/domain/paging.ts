/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Pagination: page count (the types are in `petshop-shared-api`).
 */

/** Number of pages for the total and the size (minimum 1). */
export function pageCount(total: number, size: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, size)));
}
