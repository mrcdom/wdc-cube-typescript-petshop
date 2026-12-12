/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { PurchaseOrder } from './purchase_order';
import { PurchaseOrderCriteria } from './purchase_order_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The PurchaseOrder repository: the framework's `Repository` over the `PurchaseOrder` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key; `PurchaseOrderOrderBy.MOST_RECENT_FIRST`: by `createdAt` descending.
 * - The items are an owned list (`purchase_order_items`): `insert` writes them; `update` rewrites them when projected
 *   and changed. `delete` requires a criterion (refuses to delete every order) and takes the items along.
 */
export interface PurchaseOrderRepository extends Repository<PurchaseOrder, PurchaseOrderCriteria, number> {}

/** The defaults of `PurchaseOrderRepository` (the Java interface's default methods): the implementations delegate to them. */
export const PurchaseOrderRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): PurchaseOrder {
    return { id: PV.i64, supplier: { id: PV.i64 }, unit: { id: PV.i64 }, status: 'draft', createdAt: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: PurchaseOrderRepository, id: number | null | undefined, projection?: PurchaseOrder | null): Promise<PurchaseOrder | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new PurchaseOrderCriteria().orderId().eq(id), projection);
  },
} as const;
