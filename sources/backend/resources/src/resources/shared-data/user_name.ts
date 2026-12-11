/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A user's name.
 */
import type { PetshopRepo } from 'petshop-backend-domain';

/** A user's name (or empty). */
export async function userName(repo: PetshopRepo, id: number | null | undefined): Promise<string> {
  return id ? ((await repo.users.fetchById(id))?.name ?? '') : '';
}
