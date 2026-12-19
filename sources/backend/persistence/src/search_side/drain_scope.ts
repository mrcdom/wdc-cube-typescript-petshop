/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The words of the outbox's drains (`OutboxDrainer`): what a drain claims, how it ended, whether a repo's own commit
 * outran its wait, and the bounded wait itself.
 */

/** What a drain claims: every row free, the rows due (for `graceMs` at least), or a commit's own. */
export type DrainScope = { readonly all: boolean; readonly graceMs?: number } | { readonly ids: readonly number[] };

/** How a drain ended: every row claimed indexed, a failure, or the index out of reach. */
export type DrainResult = 'drained' | 'failed' | 'offline';

/** Whether a repo's own commit outran its wait for the drain: its lists read SQL from then on. */
export interface Lagging {
  lagging: boolean;
}

/** Whether `work` settles within `ms` (its failure is the caller's); the timer cleared either way. */
export async function settlesWithin(work: Promise<unknown>, ms: number): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<false>((resolve) => (timer = setTimeout(() => resolve(false), ms)));
  try {
    return await Promise.race([work.then(() => true), late]);
  } finally {
    clearTimeout(timer);
  }
}
