/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The declared layout of each collection's table (see `tables.ts`): what the seed loading and the schema check read.
 */

/** The declared mapping of a collection. */
export interface CollectionDef {
  /** The collection's fields, in contract order: `field:type` (`?` = optional); the key first. */
  readonly fields: readonly string[];
  /**
   * The lists stored as child tables (`field:child` in `fields`; see the domain's `CHILD_LISTS`): the list field → the
   * item's columns, `field:type` (for a scalar list, its value).
   */
  readonly children?: Readonly<Record<string, readonly string[]>>;
  /**
   * The text fields with stored derived columns, computed from the field (and from each of its translation columns)
   * on every write: `sort` = its sort key (`<column>_sort`, the domain's `sortKey`), `search` = the text normalized for
   * search (`<column>_search`, `normalize`); `NULL` for an empty text. The lists sort and search by them.
   */
  readonly collated?: Readonly<Record<string, readonly ('sort' | 'search')[]>>;
  /** The key: `id`, except for stock (product × unit). */
  readonly keys?: readonly string[];
}
