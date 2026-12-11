/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Cache of computations over repositories: per version (`memo`) or per request.
 */
import type { PetshopRepo } from 'petshop-backend-domain';
import type { VersionStamp } from 'petshop-backend-domain';

/**
 * What `memo` needs from a repository: the version stamp, if the backend offers one (a framework repository does not
 * declare it; an implementation may offer it, like the in-memory stock levels').
 */
export interface Versioned {
  version?(): VersionStamp;
}

const caches = new WeakMap<object, Map<string, { stamps: VersionStamp[]; value: Promise<unknown> }>>();
/** Cache for a single request (the request repo, `PetshopRepo`): the one for backends without a version stamp. */
const requestCaches = new WeakMap<PetshopRepo, Map<string, Promise<unknown>>>();

/** Keeps the computation for as long as the request lasts (`data` belongs to one request); a failed computation leaves the cache. */
function perRequest<T>(repo: PetshopRepo, key: string, compute: () => Promise<T>): Promise<T> {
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

/**
 * A value computed over repositories, recomputed only when one of them changes.
 *
 * Works on both backends: it caches across requests only if ALL `deps` offer `version()` (memory does). Without a
 * stamp (SQL), it caches only during the request (`data` belongs to one request): the rows of a listing
 * (`customerRow` for 2400 customers) share a single computation, and the next request recomputes. Within a request,
 * the value is the one from the 1st read: a route that writes to a `deps` collection and then rereads the value must
 * use another key. The cache is tied to the first dependency's table (it lives as long as that table lives) and the
 * key carries the context language, since the value may contain translated texts. `deps` must list every collection
 * read by `compute`. It stores the promise, not the value: requests arriving while the computation runs (a
 * `Promise.all` of rows, for example) wait for the same computation instead of each rereading the collections; a
 * failed computation leaves the cache.
 */
export async function memo<T>(repo: PetshopRepo, key: string, deps: readonly object[], compute: () => Promise<T>): Promise<T> {
  const stamps: VersionStamp[] = [];
  for (const dep of deps) {
    // a repository of the framework pattern offers the stamp only where the backend has one (memory)
    const stamp = (dep as Versioned).version?.();
    if (!stamp) return perRequest(repo, key, compute);
    stamps.push(stamp);
  }
  if (stamps.length === 0) return compute();
  let cache = caches.get(stamps[0]!.owner);
  if (!cache) caches.set(stamps[0]!.owner, (cache = new Map()));
  const fullKey = `${repo.context.locale}|${key}`;
  const same = (a: VersionStamp[]) => a.length === stamps.length && a.every((s, i) => s.owner === stamps[i]!.owner && s.version === stamps[i]!.version);
  const hit = cache.get(fullKey);
  if (hit && same(hit.stamps)) return hit.value as Promise<T>;
  // store with the versions from BEFORE the computation: if something changed midway, the next request recomputes
  const value = compute();
  cache.set(fullKey, { stamps, value });
  value.catch(() => {
    if (cache.get(fullKey)?.value === value) cache.delete(fullKey);
  });
  return value;
}
