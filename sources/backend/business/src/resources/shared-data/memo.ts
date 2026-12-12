/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Cache of computations over repositories, for the length of a request.
 */
import type { PetshopRepo } from 'petshop-backend-domain';

/** Cache for a single request (the request repo, `PetshopRepo`). */
const requestCaches = new WeakMap<PetshopRepo, Map<string, Promise<unknown>>>();

/**
 * A value computed over repositories, kept for as long as the request lasts (`repo` belongs to one request): the rows
 * of a listing (`customerRow` for 2400 customers) share a single computation, and the next request recomputes. Within
 * a request, the value is the one from the 1st read: a route that writes to a collection the computation reads and
 * then rereads the value must use another key. It stores the promise, not the value: calls arriving while the
 * computation runs (a `Promise.all` of rows, for example) wait for the same computation instead of each rereading the
 * collections; a failed computation leaves the cache.
 */
export function memo<T>(repo: PetshopRepo, key: string, compute: () => Promise<T>): Promise<T> {
  let cache = requestCaches.get(repo);
  if (!cache) requestCaches.set(repo, (cache = new Map()));
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const value = compute();
  cache.set(key, value);
  value.catch(() => {
    if (cache.get(key) === value) cache.delete(key);
  });
  return value;
}
