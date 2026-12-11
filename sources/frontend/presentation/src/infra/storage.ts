/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access to browser storage, which may be missing (private window, blocked data, tests
 * with no DOM with a test double on `globalThis`): every read and write tolerates failure.
 */

type Area = 'session' | 'local';

function storageOf(area: Area): Storage | undefined {
  try {
    const target = globalThis as { sessionStorage?: Storage; localStorage?: Storage };
    return area === 'session' ? target.sessionStorage : target.localStorage;
  } catch {
    return undefined;
  }
}

/** Reads a stored value, or `undefined`. */
export function readStored(area: Area, key: string): string | undefined {
  try {
    return storageOf(area)?.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

/** Stores a value; `undefined` deletes. Failures are ignored (the value just does not survive F5). */
export function writeStored(area: Area, key: string, value: string | undefined): void {
  try {
    const storage = storageOf(area);
    if (value === undefined) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    // storage blocked: carries on without remembering
  }
}
