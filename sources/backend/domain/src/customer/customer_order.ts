/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { CUSTOMER_SORT_FIELDS, type SortTerm } from 'petshop-shared-api';

/**
 * The fields the customer list orders by (`orderBy`, in the `sort` form: `situation:asc,balance:desc`), each ascending
 * or descending, always with the tie broken by ascending id, like the core's `sortBy`: the API's `CustomerQuery`
 * `sort`. The texts (name, CPF, the unit's name) in the Portuguese collation, an empty text last; the situation on the
 * criteria's reference day, by its name (`active`, `debtor`, `inactive`).
 */
export const CUSTOMER_LIST_ORDER_FIELDS = CUSTOMER_SORT_FIELDS;
export type CustomerListOrderField = (typeof CUSTOMER_LIST_ORDER_FIELDS)[number];

/**
 * The fields the SQL customer repository orders by: those that compare the same in the database and in the service
 * (numbers, ISO dates, the situation). The texts in the Portuguese collation and the pet count are ordered by the
 * search index, or in the service.
 */
export const CUSTOMER_ORDER_FIELDS = ['id', 'situation', 'balance', 'createdAt'] as const;
export type CustomerOrderField = (typeof CUSTOMER_ORDER_FIELDS)[number];

/** The customer ordering as text (`orderBy`). */
export function customerOrderBy(terms: readonly SortTerm[]): string {
  return terms.map((t) => `${t.field}:${t.desc ? 'desc' : 'asc'}`).join(',');
}

/** The terms of a customer list `orderBy` (`CUSTOMER_LIST_ORDER_FIELDS`); an unknown field is an error. */
export function customerListOrderTerms(orderBy: string): { field: CustomerListOrderField; desc: boolean }[] {
  return orderBy.split(',').map((part) => {
    const [field, direction] = part.split(':');
    if (!(CUSTOMER_LIST_ORDER_FIELDS as readonly string[]).includes(field ?? '') || (direction !== 'asc' && direction !== 'desc')) {
      throw new Error(`customers: unknown order: ${orderBy}`);
    }
    return { field: field as CustomerListOrderField, desc: direction === 'desc' };
  });
}

/** The terms of a customer `orderBy` of the SQL repository (`CUSTOMER_ORDER_FIELDS`); another field is an error. */
export function customerOrderTerms(orderBy: string): { field: CustomerOrderField; desc: boolean }[] {
  const terms = customerListOrderTerms(orderBy);
  if (!terms.every((t) => (CUSTOMER_ORDER_FIELDS as readonly string[]).includes(t.field))) throw new Error(`customers: unknown order: ${orderBy}`);
  return terms as { field: CustomerOrderField; desc: boolean }[];
}
