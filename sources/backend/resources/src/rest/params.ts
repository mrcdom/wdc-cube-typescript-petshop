/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reading of an action's query parameters (`queryParams`) by the Resources, and the check of the requested unit.
 * Values arrive as text (the worker, from the URL) or as they came from the fluent methods (Nest); when repeated, the
 * first one wins; empty counts as absent. Wrong format = 400; a nonexistent unit = 400 and another user's = 403,
 * with the common `reason` (`request.unit_missing`, `request.not_your_unit`).
 */
import { PAGE_SIZES, RestErrors, type Page, type QueryValue, type SortTerm, type User } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { badRequest } from '../http';
import { readSortParam, sortBy, type Sortable } from '../query';
import { fail } from './resource';

/** The query parameters as the Resource receives them. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Who acts: the repo in the request context and the authenticated user. */
export interface Caller {
  repo: PetshopRepo;
  user: User;
}

/** The parameter's text (the first one, if repeated); absent or empty = `undefined`. */
export function queryText(query: QueryParams, name: string): string | undefined {
  const value = query[name];
  const first = Array.isArray(value) ? value[0] : value;
  if (first === undefined || first === null || first === '') return undefined;
  return String(first);
}

/** Optional numeric id; invalid = 400. */
export function queryId(query: QueryParams, name: string): number | undefined {
  const raw = queryText(query, name);
  if (raw === undefined) return undefined;
  if (!/^\d{1,9}$/.test(raw)) throw badRequest('request.param', { name });
  return Number(raw);
}

/** Optional ISO date; invalid = 400. */
export function queryDate(query: QueryParams, name: string): string | undefined {
  const raw = queryText(query, name);
  if (raw === undefined) return undefined;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw))) throw badRequest('request.paramDate', { name });
  return raw;
}

/** Optional closed choice; outside the list = 400. */
export function queryChoice<T extends string>(query: QueryParams, name: string, allowed: readonly T[]): T | undefined {
  const raw = queryText(query, name);
  if (raw === undefined) return undefined;
  if (!allowed.includes(raw as T)) throw badRequest('request.paramChoice', { name, allowed: allowed.join(', ') });
  return raw as T;
}

/** The requested size and page (`size` ∈ `PAGE_SIZES`, `page` from 0); wrong format = 400. */
export function queryPaging(query: QueryParams): { size: number; requested: number } {
  const rawSize = queryText(query, 'size');
  const size = rawSize ? Number(rawSize) : PAGE_SIZES[0];
  if (!(PAGE_SIZES as readonly number[]).includes(size)) throw badRequest('request.pageSize', { sizes: PAGE_SIZES.join(', ') });
  const rawPage = queryText(query, 'page');
  if (rawPage && !/^\d{1,6}$/.test(rawPage)) throw badRequest('request.page');
  return { size, requested: rawPage ? Number(rawPage) : 0 };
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

/** Sorts and pages by the query (`page` from 0, `size` ∈ `PAGE_SIZES`, `sort`); a page past the last becomes the last. */
export function queryPage<T, R = T>(
  query: QueryParams,
  items: readonly T[],
  sortable: Sortable<T>,
  defaults: readonly SortTerm[],
  map?: (record: T) => R,
): Page<R> {
  const terms = readSortParam(queryText(query, 'sort') ?? null, Object.keys(sortable));
  const { size, requested } = queryPaging(query);
  const sorted = sortBy(items, terms.length ? terms : defaults, sortable);
  const page = pageWithin(requested, sorted.length, size);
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

/** The requested unit (default: the user's first), checked (`assertUnit`). */
export async function queryUnit(caller: Caller, query: QueryParams, name = 'unit'): Promise<number> {
  const unitId = queryId(query, name) ?? caller.user.unitIds[0]!;
  await assertUnit(caller, unitId);
  return unitId;
}
