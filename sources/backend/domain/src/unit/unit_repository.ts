/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Unit } from './unit';
import { UnitCriteria } from './unit_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Unit repository: the framework's `Repository` over the `Unit` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - `insert` takes the sequence's next id when the bean has none; `update` writes the projected fields that changed.
 * - `delete` requires the `unitId` criterion.
 */
export interface UnitRepository extends Repository<Unit, UnitCriteria, number> {}

/** The defaults of `UnitRepository` (the Java interface's default methods): the implementations delegate to them. */
export const UnitRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Unit {
    return { id: PV.i64, name: PV.str, city: PV.str, state: PV.str, lat: PV.f64, long: PV.f64, hours: [], holidays: [], monthlyGoal: PV.i32 };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: UnitRepository, id: number | null | undefined, projection?: Unit | null): Promise<Unit | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new UnitCriteria().unitId().eq(id), projection);
  },
} as const;
