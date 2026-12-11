/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Server-side sorting and search (for the TDataGrid controlled mode): the terms of the action's `sort` field (the codec
 * accepts only the action's fields), `q` accent- and case-insensitive. Paging by the action's fields is `listPage`
 * (rest/params.ts).
 */
import type { SortTerm } from 'petshop-shared-api';
import { normalize } from 'petshop-backend-domain/util/text';

/** Sortable value. */
export type SortValue = string | number | boolean | null | undefined;

/** Sortable fields of a resource: name in the API → value getter. */
export type Sortable<T> = Record<string, (record: T) => SortValue>;

/** The getters of exactly the fields the API accepts in `sort` (the action's list). */
export type SortableFields<T, F extends readonly string[]> = Record<F[number], (record: T) => SortValue>;

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base', numeric: true });

/** Compares two values (nulls last, text in Portuguese collation order). */
export function compareValues(a: SortValue, b: SortValue): number {
  const an = a === null || a === undefined || a === '';
  const bn = b === null || b === undefined || b === '';
  if (an || bn) return an === bn ? 0 : an ? 1 : -1;
  if (typeof a === 'string' && typeof b === 'string') return collator.compare(a, b);
  return Number(a) - Number(b);
}

/** Sorts (a copy) by the terms, breaking ties by `id`. */
export function sortBy<T>(items: readonly T[], terms: readonly SortTerm[], sortable: Sortable<T>): T[] {
  const getters = terms.map((t) => ({ get: sortable[t.field]!, sign: t.desc ? -1 : 1 }));
  const id = (r: T) => (r as { id?: number }).id ?? 0;
  // precompute the keys: text comparison with Intl is the dominant cost
  const keyed = items.map((record) => ({ record, keys: getters.map((g) => g.get(record)) }));
  keyed.sort((x, y) => {
    for (let i = 0; i < getters.length; i++) {
      const c = compareValues(x.keys[i], y.keys[i]);
      if (c) return c * getters[i]!.sign;
    }
    return id(x.record) - id(y.record);
  });
  return keyed.map((k) => k.record);
}

const searchCache = new WeakMap<object, string>();

/** Normalized search text of a record (cached while the record does not change). */
export function searchTextOf<T extends object>(record: T, build: (record: T) => string): string {
  let text = searchCache.get(record);
  if (text === undefined) searchCache.set(record, (text = normalize(build(record))));
  return text;
}

/** Search filter: every word of `q` appears in the text. `undefined` = no filter. */
export function textFilter<T extends object>(q: string | null | undefined, build: (record: T) => string): ((record: T) => boolean) | undefined {
  const words = q ? normalize(q).split(' ').filter(Boolean) : [];
  if (!words.length) return undefined;
  return (record) => {
    const text = searchTextOf(record, build);
    return words.every((w) => text.includes(w));
  };
}
