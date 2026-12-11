/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Common mapping of the `session` subject: the registered user → the `UserSession` the API returns (sign in and reload).
 */
import type { User, UserSession } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { unitById } from '../shared-data';

/** A user's session with the given token: the user (without secrets) and their units, in their order. */
export async function sessionOf(repo: PetshopRepo, user: User, token: string): Promise<UserSession> {
  const { id, name, login, profile, initials, hue, unitIds } = user;
  const units = await Promise.all(unitIds.map((unitId) => unitById(repo, unitId)));
  return {
    token,
    user: { id, name, login, profile, initials, hue, unitIds: [...unitIds] },
    units: units.flatMap((unit) => (unit ? [{ id: unit.id, name: unit.name, city: unit.city, state: unit.state }] : [])),
  };
}
