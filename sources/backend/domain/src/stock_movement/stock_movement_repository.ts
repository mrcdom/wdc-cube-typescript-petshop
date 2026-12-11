/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-framework-domain';
import { fetchByKey } from '../repository_defaults';
import type { StockMovement } from './stock_movement';
import { StockMovementCriteria } from './stock_movement_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The StockMovement repository: the framework's `Repository` over the `StockMovement` bean (wdc-framework-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-framework-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 *
 * Phase 2: the backends still serve this subject through the generic repositories (see `PetshopRepo`); the interface
 * settles the shape the subject converts to.
 */
export interface StockMovementRepository extends Repository<StockMovement, StockMovementCriteria, number> {}

/** The defaults of `StockMovementRepository` (the Java interface's default methods): the implementations delegate to them. */
export const StockMovementRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): StockMovement {
    return { id: PV.i64, product: { id: PV.i64 }, unit: { id: PV.i64 }, kind: 'in', quantity: PV.i32, at: PV.str, user: { id: PV.i64 } };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: StockMovementRepository, id: number | null | undefined, projection?: StockMovement | null): Promise<StockMovement | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new StockMovementCriteria().movementId().eq(id), projection);
  },
} as const;
