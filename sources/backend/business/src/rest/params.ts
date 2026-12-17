/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What the implementations share around the action's fields: the page of a list (by its `sort`, `size` and `page` fields)
 * and the check of the requested unit (a nonexistent unit = 400 and another user's = 403, with the common `reason`:
 * `request.unit_missing`, `request.not_your_unit`). The fields themselves are read and validated by their codecs.
 */
import { PAGE_SIZES, RestErrors, type Page, type SortTerm, type User } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { sortBy, type Sortable } from '../query';
import { fail } from './resource';

/** Who acts: the repo in the request context and the authenticated user. */
export interface Caller {
  repo: PetshopRepo;
  user: User;
}

/** The effective page: the requested one, or the last one if it goes beyond it. */
export function pageWithin(requested: number, total: number, size: number): number {
  return Math.min(requested, Math.max(0, Math.ceil(total / size) - 1));
}

/** The order and the page a list action asks for (its fields). */
export interface ListFields {
  readonly sort: readonly SortTerm[];
  readonly size?: number | undefined;
  readonly page?: number | undefined;
}

/** Sorts and pages by the action's fields (`sort`; `size`, default the first of `PAGE_SIZES`; `page` from 0); a page past the last becomes the last. */
export function listPage<T, R = T>(
  list: ListFields,
  items: readonly T[],
  sortable: Sortable<T>,
  defaults: readonly SortTerm[],
  map?: (record: T) => R,
): Page<R> {
  const terms = list.sort;
  const size = list.size ?? PAGE_SIZES[0];
  const sorted = sortBy(items, terms.length ? terms : defaults, sortable);
  const page = pageWithin(list.page ?? 0, sorted.length, size);
  const slice = sorted.slice(page * size, page * size + size);
  return { items: map ? slice.map(map) : (slice as unknown as R[]), total: sorted.length, page, size };
}

/** Does the unit exist and belong to the user? Otherwise, 400 (`request.unit_missing`) or 403 (`request.not_your_unit`). */
export async function assertUnit(caller: Caller, unitId: number): Promise<void> {
  // prettier-ignore
  if (!(await caller.repo.units.fetchById(unitId))) throw fail(RestErrors.UnitMissing, 'request.unitMissing');

  if (!caller.user.unitIds.includes(unitId)) throw fail(RestErrors.NotYourUnit, 'request.notYourUnit');
}

/** The requested unit (default: the user's first), checked (`assertUnit`). */
export async function requestedUnit(caller: Caller, unitId: number | undefined): Promise<number> {
  const id = unitId ?? caller.user.unitIds[0]!;
  await assertUnit(caller, id);
  return id;
}
