/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Customer } from './customer';
import { CustomerCriteria } from './customer_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Customer repository: the framework's `Repository` over the `Customer` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - `petCount` and `situation` are derived (read-only): asked in a projection, ignored on write. The situation needs
 *   the reference day: the criteria's `on(day)`, or else the context's today.
 * - The phones are an owned list (`customer_phones`): `insert` writes them; `update` rewrites them when projected and
 *   changed. `delete` requires a criterion (refuses to delete every customer) and takes the phones along; the caller
 *   checks the rest (pets, visits, sales) before.
 */
export interface CustomerRepository extends Repository<Customer, CustomerCriteria, number> {}

/** The defaults of `CustomerRepository` (the Java interface's default methods): the implementations delegate to them. */
export const CustomerRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Customer {
    return {
      id: PV.i64,
      name: PV.str,
      cpf: PV.str,
      email: PV.str,
      cep: PV.str,
      address: PV.str,
      referredBy: { id: PV.i64 },
      marketing: PV.bool,
      balance: PV.i32,
      createdAt: PV.str,
      unit: { id: PV.i64 },
    };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: CustomerRepository, id: number | null | undefined, projection?: Customer | null): Promise<Customer | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new CustomerCriteria().customerId().eq(id), projection);
  },
} as const;
