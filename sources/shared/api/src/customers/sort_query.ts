/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Internal helper of the list actions (customers and pets): sorting as a query parameter.
 */
import type { SortTerm } from '../rest_types';

/** `sort=field:asc,field2:desc` (absent without terms). */
export function sortQuery(terms: readonly SortTerm[]): string | undefined {
  return terms.length ? terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',') : undefined;
}
