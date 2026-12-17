/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { PET_SORT_FIELDS, type SortTerm } from 'petshop-shared-api';

/**
 * The fields the pet list orders by (`orderBy`, in the `sort` form: `speciesName:asc,birth:desc`), each ascending or
 * descending, always with the tie broken by ascending id, like the core's `sortBy`: the API's `PetQuery` `sort`. The
 * texts (the pet's, the customer's, the species' and the breed's names, those two in the request's language) in the
 * Portuguese collation, an empty text last; the birth by its date (unknown last); the size in the order of `SIZES`.
 */
export const PET_LIST_ORDER_FIELDS = PET_SORT_FIELDS;
export type PetListOrderField = (typeof PET_LIST_ORDER_FIELDS)[number];

/** The pet ordering as text (`orderBy`). */
export function petOrderBy(terms: readonly SortTerm[]): string {
  return terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',');
}

/** The terms of a pet list `orderBy`; an unknown field is an error. */
export function petListOrderTerms(orderBy: string): { field: PetListOrderField; desc: boolean }[] {
  return orderBy.split(',').map((part) => {
    const [field, direction] = part.split(':');
    if (!(PET_LIST_ORDER_FIELDS as readonly string[]).includes(field ?? '') || (direction !== 'asc' && direction !== 'desc')) {
      throw new Error(`pets: unknown order: ${orderBy}`);
    }
    return { field: field as PetListOrderField, desc: direction === 'desc' };
  });
}
