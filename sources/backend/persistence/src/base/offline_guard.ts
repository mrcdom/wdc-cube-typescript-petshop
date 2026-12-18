/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The readers over the index, guarded: a read that finds the engine out of reach (`OfflineException`, at once — the
 * requests have no retries) tells the backend, which marks the search side `down`, so the repos opened from then on
 * read SQL. The read itself fails (a list read by the index's order cannot be answered by SQL's in its place); the
 * next ones do not wait on a dead index.
 */
import { OfflineException } from 'wdc-persistence-domain';

/** Whether an error (or one of its causes) is the engine out of reach. */
export function isOffline(caught: unknown): boolean {
  for (let error = caught, depth = 0; error != null && depth < 8; error = (error as { cause?: unknown }).cause, depth++) {
    if (error instanceof OfflineException) return true;
  }
  return false;
}

/** The reader, each of its asynchronous answers watched: one that fails out of reach calls `down` first. */
export function offlineGuard<T extends object>(reader: T, down: (caught: unknown) => void): T {
  return new Proxy(reader, {
    get(target, name, receiver) {
      const value = Reflect.get(target, name, receiver) as unknown;
      if (typeof value !== 'function' || name === 'constructor') return value;
      return (...args: unknown[]) => {
        const answer = (value as (...a: unknown[]) => unknown).apply(target, args);
        if (!(answer instanceof Promise)) return answer;
        return answer.catch((caught: unknown) => {
          if (isOffline(caught)) down(caught);
          throw caught;
        });
      };
    },
  });
}
