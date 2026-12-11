/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-framework-domain';
import { fetchByKey } from '../repository_defaults';
import type { Sale } from './sale';
import { SaleCriteria } from './sale_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Sale repository: the framework's `Repository` over the `Sale` bean (wdc-framework-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-framework-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The items and payments are owned lists (`sale_items`, `sale_payments`): `insert` writes them; `update` rewrites a
 *   list when it is projected and changed; `delete` removes them with the sales (refuses empty criteria).
 * - `itemCount` is derived (the sum of the items' quantities), read-only.
 * - Criteria over the child lists: `productId` (an item of the product), `paymentMethod` (a payment of the method).
 */
export interface SaleRepository extends Repository<Sale, SaleCriteria, number> {}

/** The defaults of `SaleRepository` (the Java interface's default methods): the implementations delegate to them. */
export const SaleRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Sale {
    return {
      id: PV.i64,
      unit: { id: PV.i64 },
      cashRegister: { id: PV.i64 },
      seller: { id: PV.i64 },
      customer: { id: PV.i64 },
      status: 'draft',
      total: PV.i32,
      at: PV.str,
    };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: SaleRepository, id: number | null | undefined, projection?: Sale | null): Promise<Sale | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new SaleCriteria().saleId().eq(id), projection);
  },
} as const;
