/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * A user's name.
 */
import type { PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';

const PV = ProjectionValues.INSTANCE;

/** A user's name (or empty). */
export async function userName(repo: PetshopRepo, id: number | null | undefined): Promise<string> {
  // prettier-ignore
  return id ? ((await repo.users.fetchById(id, { id: PV.i64, name: PV.str }))?.name ?? '') : '';
}
