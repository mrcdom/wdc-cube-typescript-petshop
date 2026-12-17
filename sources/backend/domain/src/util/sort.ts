/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The service's sort of rows read whole (the lists that order by what SQL does not, the sale export over SQL): the
 * texts in the Portuguese collation, the empty values last ascending and first descending, the ties by `id`.
 */

/** Sortable value. */
export type SortValue = string | number | boolean | null | undefined;

/** Sortable fields of a resource: name in the API → value getter. */
export type Sortable<T> = Record<string, (record: T) => SortValue>;

/** A term of an order: a field and its direction. */
export interface SortTermOf<F extends string = string> {
  readonly field: F;
  readonly desc?: boolean | undefined;
}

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
export function sortBy<T>(items: readonly T[], terms: readonly SortTermOf[], sortable: Sortable<T>): T[] {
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
