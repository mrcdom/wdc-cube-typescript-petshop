/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The conformance suite of the repositories in the framework pattern (plan-repositories): the same checks over the
 * memory backend and each SQL database (PGlite always, PostgreSQL with `PETSHOP_PG_URL`), on the seed at the tests'
 * anchor. Each test opens its own store.
 */
import type { Locale, PetshopRepo } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { backendOn, newStore, TODAY } from '../support/backends';

export const PV = ProjectionValues.INSTANCE;

/** A seeded store and its repositories, in a language (default pt-BR). */
export async function openRepo(locale: Locale = 'pt-BR'): Promise<{ repo: PetshopRepo; as: (locale: Locale) => PetshopRepo }> {
  const backend = backendOn(newStore());
  await backend.ready();
  const as = (other: Locale): PetshopRepo => backend.open({ locale: other, today: () => TODAY, now: () => `${TODAY}T11:30`, user: null });
  return { repo: as(locale), as };
}
