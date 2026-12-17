/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */

/**
 * What the cases of a {@link CountEachRepository.countEach} are the values of: a field of the subject, each case's key
 * a value of it (`'dog'`, `'small'`, `'3'`). The fields a repository groups by are its own (`PetListRepository`:
 * `speciesId`, `size`; `CustomerListRepository`: `unitId`; `ProductListRepository`: `stockStatus`).
 */
export type CountGroup = string;

/**
 * How many rows of a criteria meet each of some cases — a list's panel counting each value of a filter (each stock
 * status, each species) under the other filters. A case is a criteria of the same subject holding only the value's
 * condition (`new PetCriteria().size().eq('small')`), with what its condition reads (the unit of the stock, `stockOf`;
 * the day of the situation, `on`) as the criteria's. Each count is that of the criteria and the case together, on every
 * engine.
 *
 * With `group` (the cases are the values of one field), the search index answers in one aggregate grouped by it
 * (`terms`), the criteria's conditions read once — a text search is not run again for each value; SQL, and the index
 * without `group`, count each case.
 *
 * @typeParam C the criteria of the subject
 */
export interface CountEachRepository<C> {
  countEach<K extends string>(criteria: C, cases: { readonly [P in K]: C }, group?: CountGroup): Promise<Record<K, number>>;
}
