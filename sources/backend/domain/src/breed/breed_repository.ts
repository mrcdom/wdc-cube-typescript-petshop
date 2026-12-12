/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Breed } from './breed';
import { BreedCriteria } from './breed_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Breed repository: the framework's `Repository` over the `Breed` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - `delete` requires the `breedId` criterion.
 */
export interface BreedRepository extends Repository<Breed, BreedCriteria, number> {}

/** The defaults of `BreedRepository` (the Java interface's default methods): the implementations delegate to them. */
export const BreedRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Breed {
    return { id: PV.i64, species: { id: PV.str }, group: PV.str, name: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: BreedRepository, id: number | null | undefined, projection?: Breed | null): Promise<Breed | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new BreedCriteria().breedId().eq(id), projection);
  },
} as const;
