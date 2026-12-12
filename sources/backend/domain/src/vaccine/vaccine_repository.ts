/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Vaccine } from './vaccine';
import { VaccineCriteria } from './vaccine_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Vaccine repository: the framework's `Repository` over the `Vaccine` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - `delete` requires a criterion.
 */
export interface VaccineRepository extends Repository<Vaccine, VaccineCriteria, number> {}

/** The defaults of `VaccineRepository` (the Java interface's default methods): the implementations delegate to them. */
export const VaccineRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Vaccine {
    return { id: PV.i64, pet: { id: PV.i64 }, name: PV.str, date: PV.str, batch: PV.str, next: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: VaccineRepository, id: number | null | undefined, projection?: Vaccine | null): Promise<Vaccine | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new VaccineCriteria().vaccineId().eq(id), projection);
  },
} as const;
