/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Species } from './species';
import { SpeciesCriteria } from './species_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Species repository: the framework's `Repository` over the `Species` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - Text key; without `orderBy`, insertion order (the `pos` column in SQL).
 * - `insert` writes the name in the context's language and in the default; `delete` requires the `speciesId` criterion.
 */
export interface SpeciesRepository extends Repository<Species, SpeciesCriteria, string> {}

/** The defaults of `SpeciesRepository` (the Java interface's default methods): the implementations delegate to them. */
export const SpeciesRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Species {
    return { id: PV.str, name: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: SpeciesRepository, id: string | null | undefined, projection?: Species | null): Promise<Species | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new SpeciesCriteria().speciesId().eq(id), projection);
  },
} as const;
