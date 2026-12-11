/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The sort keys and search texts of the memory backend: what SQL stores next to a text column (`name_sort`,
 * `name_search`), computed here by the same functions of the domain (`sortKey`, `normalize`), cached by text (the
 * lists sort and search the same few thousand names on every request).
 */
import { normalize, sortKey } from 'petshop-backend-domain/util/text';

/** Entries kept per cache before it starts over (the catalog's texts are a few tens of thousands). */
const LIMIT = 100_000;

function cached(compute: (text: string) => string): (text: string | null | undefined) => string | null {
  const cache = new Map<string, string>();
  return (text) => {
    if (text == null || text === '') return null;
    let value = cache.get(text);
    if (value === undefined) {
      if (cache.size >= LIMIT) cache.clear();
      cache.set(text, (value = compute(text)));
    }
    return value;
  };
}

/** The text's sort key (`sortKey`); `null` for an empty text (sorts last, as in SQL). */
export const sortKeyOf = cached(sortKey);

/** The text normalized for search (`normalize`); `null` for an empty text (holds no word). */
export const searchTextOf = cached(normalize);
