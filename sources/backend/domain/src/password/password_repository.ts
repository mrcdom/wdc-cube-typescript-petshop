/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-framework-domain';
import { fetchByKey } from '../repository_defaults';
import type { Password } from './password';
import { PasswordCriteria } from './password_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The Password repository: the framework's `Repository` over the `Password` bean (wdc-framework-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-framework-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - Key: the user's id.
 *
 * Phase 2: the backends still serve this subject through the generic repositories (see `PetshopRepo`); the interface
 * settles the shape the subject converts to.
 */
export interface PasswordRepository extends Repository<Password, PasswordCriteria, number> {}

/** The defaults of `PasswordRepository` (the Java interface's default methods): the implementations delegate to them. */
export const PasswordRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): Password {
    return { user: { id: PV.i64 }, hash: PV.str };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: PasswordRepository, id: number | null | undefined, projection?: Password | null): Promise<Password | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new PasswordCriteria().userId().eq(id), projection);
  },
} as const;
