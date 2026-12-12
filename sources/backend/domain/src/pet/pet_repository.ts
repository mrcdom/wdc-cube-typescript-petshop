/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { Pet } from './pet';
import { PetCriteria } from './pet_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Pet repository: the framework's `Repository` over the `Pet` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The weights and photos are owned lists (`pet_weights`, `pet_photos`): `insert` writes them; `update` rewrites them
 *   when projected and changed. `delete` requires a criterion and takes them along; the caller deletes the vaccines and
 *   medical notes and unlinks the offspring before.
 */
export interface PetRepository extends Repository<Pet, PetCriteria, number> {}

/** The defaults of `PetRepository` (the Java interface's default methods): the implementations delegate to them. */
export const PetRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Pet {
    return {
      id: PV.i64,
      customer: { id: PV.i64 },
      name: PV.str,
      species: { id: PV.str },
      breed: { id: PV.i64 },
      size: 'M',
      sex: 'M',
      coat: PV.str,
      birth: PV.str,
      neutered: PV.bool,
      mainPhoto: { id: PV.i64 },
      father: { id: PV.i64 },
      mother: { id: PV.i64 },
      allergies: PV.str,
    };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: PetRepository, id: number | null | undefined, projection?: Pet | null): Promise<Pet | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new PetCriteria().petId().eq(id), projection);
  },
} as const;
