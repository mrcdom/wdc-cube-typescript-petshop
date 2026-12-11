/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The user as the API sees it: the projection the resources fetch with, and the bean → DTO conversion (and back, for
 * the writes). The units come with the user in the same query (`User.units`, the child table `user_units`).
 */
import type { User as UserDto } from 'petshop-shared-api';
import { fetchAll, User, UserCriteria, type PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';

const PV = ProjectionValues.INSTANCE;

/** The record's fields, with the keys of the units in order: what the API's `User` has. */
export function userRecordProjection(): User {
  return {
    id: PV.i64,
    name: PV.str,
    login: PV.str,
    profile: 'manager',
    units: PV.singletonList({ position: PV.i32, unit: { id: PV.i64 } }),
    initials: PV.str,
    hue: PV.i32,
  };
}

/** The API's record of a user bean (fetched with `userRecordProjection`). */
export function userOf(user: User): UserDto {
  return {
    id: user.id!,
    name: user.name ?? '',
    login: user.login ?? '',
    profile: user.profile!,
    unitIds: (user.units ?? []).map((u) => u.unit!.id!),
    initials: user.initials ?? '',
    hue: user.hue ?? 0,
  };
}

/** A user bean from the API's record (for the writes). */
export function userBeanOf(user: Omit<UserDto, 'id'> & { id?: number }): User {
  const bean = new User();
  if (user.id !== undefined) bean.id = user.id;
  bean.name = user.name;
  bean.login = user.login;
  bean.profile = user.profile;
  bean.units = user.unitIds.map((id) => ({ unit: { id } }));
  bean.initials = user.initials;
  bean.hue = user.hue;
  return bean;
}

/** A user (the API's record), or `null` (one query, with the units). */
export async function userById(repo: PetshopRepo, id: number): Promise<UserDto | null> {
  const user = await repo.users.fetchById(id, userRecordProjection());
  return user ? userOf(user) : null;
}

/** The users (the API's records) that match, by key (one query per `RowCap` page, with the units). */
export async function usersOf(repo: PetshopRepo, criteria: UserCriteria): Promise<UserDto[]> {
  return (await fetchAll(repo.users, criteria.withProjection(userRecordProjection()))).map(userOf);
}

/** Every user's name, by id. */
export async function userNames(repo: PetshopRepo): Promise<Map<number, string>> {
  const users = await fetchAll(repo.users, new UserCriteria().withProjection({ id: PV.i64, name: PV.str }));
  return new Map(users.map((u) => [u.id!, u.name ?? '']));
}
