/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the repository interfaces share: the lookup by key of the Java `fetchById` default, and the internal read of
 * every row by paging (the `RowCap` holds for every `fetch`).
 */
import { RowCap, type Criteria, type ReadOnlyRepository } from 'wdc-persistence-domain';
import type { PetshopCriteria } from './petshop_criteria';

/**
 * The Java `fetchById` default: the criteria with equality on the key, with the projection (or `newProjection()`),
 * resolved by `fetch(criteria, 0, 1)`; `null` when there is no row.
 */
export async function fetchByKey<E, C extends PetshopCriteria<E>>(
  repository: Pick<ReadOnlyRepository<E, C, unknown>, 'fetch' | 'newProjection'>,
  criteria: C,
  projection: E | null | undefined,
): Promise<E | null> {
  const found = await repository.fetch(criteria.withProjection(projection ?? repository.newProjection()), 0, 1);
  return found[0] ?? null;
}

/**
 * INTERNAL server read of every row that matches, page by page (`RowCap.MAX_ROWS` each), in the criteria's order (by
 * key when none: a stable order is what makes the pages add up). For the services that scan a collection to sort or
 * filter what the repository does not (text in Portuguese collation, accent-insensitive search): never hand the result
 * to the client without paging it.
 */
export async function fetchAll<E, C extends Criteria>(repository: Pick<ReadOnlyRepository<E, C, unknown>, 'fetch'>, criteria: C): Promise<E[]> {
  const out: E[] = [];
  for (let offset = 0; ; offset += RowCap.MAX_ROWS) {
    const page = await repository.fetch(criteria, offset, RowCap.MAX_ROWS);
    out.push(...page);
    if (page.length < RowCap.MAX_ROWS) return out;
  }
}

/** The first row the criteria select (in their order; by key when none), or `null`: `fetch(criteria, 0, 1)`. */
export async function fetchOne<E, C extends Criteria>(repository: Pick<ReadOnlyRepository<E, C, unknown>, 'fetch'>, criteria: C): Promise<E | null> {
  const [first] = await repository.fetch(criteria, 0, 1);
  return first ?? null;
}
