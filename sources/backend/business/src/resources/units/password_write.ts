/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Writing a user's changed password (create and update of a user): the row is inserted the first time, updated
 * afterwards.
 */
import type { PetshopRepo } from 'petshop-backend-domain';

/** Stores the user's password hash (inserts or updates the user's row). */
export async function savePassword(repo: PetshopRepo, userId: number, hash: string): Promise<void> {
  // prettier-ignore
  const stored = await repo.passwords.fetchById(userId);

  await repo.passwords.insertOrUpdate({ user: { id: userId }, hash }, stored);
}
