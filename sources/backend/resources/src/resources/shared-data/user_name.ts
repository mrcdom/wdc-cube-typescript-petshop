/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A user's name.
 */
import type { PetshopData } from 'petshop-backend-domain';

/** A user's name (or empty). */
export async function userName(data: PetshopData, id: number | null | undefined): Promise<string> {
  return id ? ((await data.users.fetchById(id))?.name ?? '') : '';
}
