/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * One tab at a time holds the database, in the disk build: PGlite cannot open the same IndexedDB database in two tabs
 * (there is no service worker on `file://` to share one). The tab that holds it holds a Web Lock (`navigator.locks`);
 * another tab that opens finds the lock taken and asks whether to take over. Taking over is a message on a
 * `BroadcastChannel`: the holder closes its database, shows that it was taken over and lets the lock go, and the new
 * tab gets it. A holder that does not answer (a frozen tab) loses the lock after a while (`steal`).
 */

const LOCK = 'petshop-database';
const CHANNEL = 'petshop-database';
/** How long a take-over waits for the holder before stealing the lock. */
const STEAL_AFTER_MS = 8000;

/** What the tab does around the lock. */
export interface TabLockHandlers {
  /** Another tab holds the database: show it, and call `takeOver` when the person chooses this tab. */
  busy(takeOver: () => void): void;
  /** Another tab is taking over: close the database (the lock goes once this ends) and show it. */
  takenOver(): Promise<void>;
}

/**
 * Resolves once this tab holds the database (at once where the browser has no Web Locks). With `takeOver`, takes it
 * from the tab that holds it without asking.
 */
export function holdDatabase(handlers: TabLockHandlers, takeOver = false): Promise<void> {
  if (!('locks' in navigator) || typeof BroadcastChannel === 'undefined') return Promise.resolve();
  const channel = new BroadcastChannel(CHANNEL);

  return new Promise<void>((held) => {
    /** Holds the lock until another tab takes over (or steals it). */
    const keep = async () => {
      held();
      await new Promise<void>((release) => {
        channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
          if (event.data?.type !== 'take-over') return;
          channel.onmessage = null;
          void handlers.takenOver().finally(release);
        };
      });
    };

    const take = () => {
      channel.postMessage({ type: 'take-over' });
      const waiting = new AbortController();
      const timer = setTimeout(() => {
        waiting.abort();
        void navigator.locks.request(LOCK, { steal: true }, keep).catch(stolenFromUs);
      }, STEAL_AFTER_MS);
      void navigator.locks
        .request(LOCK, { signal: waiting.signal }, () => {
          clearTimeout(timer);
          return keep();
        })
        .catch((caught: unknown) => {
          if (!waiting.signal.aborted) stolenFromUs(caught);
        });
    };

    /** Another tab stole the lock: this one stops using the database as if asked. */
    const stolenFromUs = (caught: unknown) => {
      if ((caught as { name?: string } | null)?.name === 'AbortError') void handlers.takenOver();
    };

    void navigator.locks
      .request(LOCK, { ifAvailable: true }, (lock) => {
        if (lock) return keep();
        if (takeOver) take();
        else handlers.busy(take);
        return undefined;
      })
      .catch(stolenFromUs);
  });
}
