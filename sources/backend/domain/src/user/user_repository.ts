/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 */
import { ProjectionValues, type Repository } from 'wdc-persistence-domain';
import { fetchByKey } from '../repository_defaults';
import type { User } from './user';
import { UserCriteria } from './user_criteria';

const PV = ProjectionValues.INSTANCE;

/**
 * The User repository: the framework's `Repository` over the `User` bean (wdc-persistence-domain).
 *
 * Rules of every repository of the pet shop (the framework's contract, wdc-persistence-domain `Repository`):
 *
 * - `fetch` follows the `RowCap` (without `limit`, more than 1000 rows is an error); `fetchAll` (repository_defaults)
 *   pages it for the services that must scan a collection.
 * - The criteria carry the projection (`withProjection`); without one, `newProjection()`: the scalar fields and the
 *   foreign keys (`{ id }`), no lists.
 * - Without `orderBy`, by key.
 * - The units are an owned list (`user_units`): written with the user (cascade); `update` rewrites them when they are
 *   projected and changed.
 * - `delete` only by key (`userId`): the other subjects keep the user's id (visits, sales, notes, files); the action
 *   checks what must not be orphaned. The user's changed password goes with it, in both backends (SQL: the
 *   `ON DELETE CASCADE` of `passwords`; memory: the repository deletes it).
 */
export interface UserRepository extends Repository<User, UserCriteria, number> {}

/** The defaults of `UserRepository` (the Java interface's default methods): the implementations delegate to them. */
export const UserRepository = {
  /** The scalar fields and the foreign keys. */
  newProjection(): User {
    return { id: PV.i64, name: PV.str, login: PV.str, profile: 'manager', initials: PV.str, hue: PV.i32 };
  },

  /** By key, with the projection (`null`: `newProjection()`); `null` when there is no row. */
  fetchById(repository: UserRepository, id: number | null | undefined, projection?: User | null): Promise<User | null> {
    if (id == null) return Promise.resolve(null);
    return fetchByKey(repository, new UserCriteria().userId().eq(id), projection);
  },
} as const;
