/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The stored derived columns of a text (`name_sort`, `name_search`): what the seed loading and the repositories write
 * next to the text, and what the lists sort and search by.
 */
import { normalize, sortKey } from 'petshop-backend-domain/util/text';

/** The derived value of a text: its sort key (`sortKey`) or its search text (`normalize`); `null` for an empty text. */
export function collatedValue(kind: 'sort' | 'search', text: unknown): string | null {
  if (typeof text !== 'string' || text === '') return null;
  return kind === 'sort' ? sortKey(text) : normalize(text);
}
