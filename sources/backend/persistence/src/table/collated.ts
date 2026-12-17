/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stored sort key of a text (`name_sort`): what the seed loading and the repositories write next to the text, and
 * what the lists sort by. The search texts (`name_search`) the database generates (migration 6).
 */
import { sortKey } from 'petshop-backend-domain/util/text';

/** The derived value of a text: its sort key (`sortKey`); `null` for an empty text. */
export function collatedValue(_kind: 'sort', text: unknown): string | null {
  if (typeof text !== 'string' || text === '') return null;
  return sortKey(text);
}
