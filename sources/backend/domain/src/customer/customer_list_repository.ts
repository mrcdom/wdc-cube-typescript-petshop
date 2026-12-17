/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import type { Counted } from 'wdc-persistence-domain';
import type { CountEachRepository } from '../count_each';
import type { Customer } from './customer';
import type { CustomerCriteria } from './customer_criteria';

/**
 * The customers as the list reads them (`PetshopRepo.customerList`: the list, its panel, the customer picker): the
 * reads of `CustomerRepository` the list makes, with the same criteria (`CustomerCriteria`: the unit, the situation on
 * the reference day, the search words, the keys) and the same answers. Answered by the search index when the backend
 * has a search side, by the SQL repository otherwise.
 *
 * The projection holds the row's fields: the record (`id`, `name`, `cpf`, `phones`, `email`, `cep`, `address`,
 * `referredBy.id`, `marketing`, `balance`, `createdAt`, `unit.id`), the unit's name and the derived `petCount` and
 * `situation` (on the criteria's day).
 *
 * The order (`CUSTOMER_LIST_ORDER_FIELDS` terms): each repository says which terms it orders by (`orders`); the SQL one
 * those of `CUSTOMER_ORDER_FIELDS`, the index every term, the situation only as the first one.
 */
export interface CustomerListRepository extends CountEachRepository<CustomerCriteria> {
  count(criteria: CustomerCriteria): Promise<number>;
  fetch(criteria: CustomerCriteria, offset?: number, limit?: number): Promise<Customer[]>;
  /** The slice and the total of the criteria in one read. */
  fetchAndCount(criteria: CustomerCriteria, offset?: number, limit?: number): Promise<Counted<Customer>>;
  /** Whether the repository orders by these terms (`orderBy` of `CUSTOMER_LIST_ORDER_FIELDS`). */
  orders(orderBy: string): boolean;
}
