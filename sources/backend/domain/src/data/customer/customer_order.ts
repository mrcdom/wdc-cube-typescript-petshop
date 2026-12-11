/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { SortTerm } from 'petshop-shared-api';

/**
 * The fields the customer repositories know how to sort by (`orderBy`, in the `sort` form:
 * `situation:asc,balance:desc`), always with the tie broken by ascending id, like the core's `sortBy`. Only values
 * that compare the same in the database and in the service (numbers, ISO dates, the situation); text in Portuguese
 * collation order stays in the service.
 */
export const CUSTOMER_ORDER_FIELDS = ['id', 'situation', 'balance', 'createdAt'] as const;
export type CustomerOrderField = (typeof CUSTOMER_ORDER_FIELDS)[number];

/** The customer ordering as text (`orderBy`). */
export function customerOrderBy(terms: readonly SortTerm[]): string {
  return terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',');
}

/** The terms of a customer `orderBy`; an unknown field is an error. */
export function customerOrderTerms(orderBy: string): { field: CustomerOrderField; desc: boolean }[] {
  return orderBy.split(',').map((part) => {
    const [field, direction] = part.split(':');
    if (!(CUSTOMER_ORDER_FIELDS as readonly string[]).includes(field ?? '') || (direction !== 'asc' && direction !== 'desc')) {
      throw new Error(`customers: ordem desconhecida: ${orderBy}`);
    }
    return { field: field as CustomerOrderField, desc: direction === 'desc' };
  });
}
