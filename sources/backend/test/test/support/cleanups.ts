/*
 * What a test leaves to undo (its stores, its APIs, its indexes), undone after it, together.
 */
import { afterEach } from 'vitest';

const cleanups: (() => Promise<void>)[] = [];

/** Undone after the test. */
export function afterTest(cleanup: () => Promise<void>): void {
  cleanups.push(cleanup);
}

/** Undone after the test, ahead of what was registered before (what runs over a store: before the store goes). */
export function afterTestFirst(cleanup: () => Promise<void>): void {
  cleanups.unshift(cleanup);
}

afterEach(async () => {
  const pending = cleanups.splice(0);
  await Promise.all(pending.map((cleanup) => cleanup().catch(() => undefined)));
});
