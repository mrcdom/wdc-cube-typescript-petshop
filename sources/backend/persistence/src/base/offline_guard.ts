/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The readers over the index, guarded. A read that finds the engine out of reach (`OfflineException`, at once — the
 * requests have no retries of the client's) is sent once more after a short pause (`TRANSIENT_RETRY_MS`) when the
 * failure may pass (a refused or reset connection, not a timeout): one passing error changes nothing. When it fails
 * again (or timed out), the guard tells the backend, which marks the search side `down` (the repos opened from then on
 * read SQL), and the read fails with the engine's error: the action that asked it is run again over a repo opened
 * anew, over SQL (`ApiImpl.run`), so the request still answers — with SQL's answer, the same.
 */
import { isOffline, isTransient } from 'petshop-backend-domain';

/** The pause before a read or a drain out of reach is sent again (once): a passing error of the cluster. */
export const TRANSIENT_RETRY_MS = 50;

/** Waits `ms` without holding a Node process up. */
export function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms) as { unref?: () => void };
    timer.unref?.();
  });
}

/** Runs `work`; a transient failure (`isTransient`) runs it once more after `TRANSIENT_RETRY_MS`. */
export async function retriedOnce<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (caught) {
    if (!isTransient(caught)) throw caught;
    await pause(TRANSIENT_RETRY_MS);
    return work();
  }
}

/**
 * The reader, each of its asynchronous answers watched: one that fails out of reach is retried once (`retriedOnce`);
 * failing again, it calls `down` first.
 */
export function offlineGuard<T extends object>(reader: T, down: (caught: unknown) => void): T {
  return new Proxy(reader, {
    get(target, name, receiver) {
      const value = Reflect.get(target, name, receiver) as unknown;
      if (typeof value !== 'function' || name === 'constructor') return value;
      const method = value as (...a: unknown[]) => unknown;
      return (...args: unknown[]) => {
        const answer = method.apply(target, args);
        if (!(answer instanceof Promise)) return answer;
        return answer
          .catch((caught: unknown) => {
            if (!isTransient(caught)) throw caught;
            return pause(TRANSIENT_RETRY_MS).then(() => method.apply(target, args));
          })
          .catch((caught: unknown) => {
            if (isOffline(caught)) down(caught);
            throw caught;
          });
      };
    },
  });
}
