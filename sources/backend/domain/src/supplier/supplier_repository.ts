/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Supplier } from './supplier';
import { SupplierCriteria } from './supplier_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Supplier repository: the framework's `Repository` over the `Supplier` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - `productCount` and `openOrderCount` are derived (read-only): asked in a projection, ignored on write.
 * - The contacts are an owned list (`supplier_contacts`): `insert` writes them; `update` rewrites them when projected
 *   and changed. `delete` requires a criterion (refuses to delete every supplier) and takes the contacts along; the
 *   caller checks the rest (products, purchase orders) before.
 */
export interface SupplierRepository extends Repository<Supplier, SupplierCriteria, number> {}

/** The defaults of `SupplierRepository` (the Java interface's default methods): the implementations delegate to them. */
export const SupplierRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Supplier {
    return { id: PV.i64, name: PV.str, cnpj: PV.str, leadDays: PV.i32 };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: SupplierRepository, id: number | null | undefined, projection?: Supplier | null): Promise<Supplier | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new SupplierCriteria().supplierId().eq(id), projection);
  },
} as const;
