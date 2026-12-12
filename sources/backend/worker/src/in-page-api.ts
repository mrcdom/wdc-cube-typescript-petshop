/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The API run inside the page itself, for the self-contained version opened from the disk (`file://`), where there
 * is no service worker. The same router and in-memory data as the worker; the journal in IndexedDB when the browser
 * allows it for local files (Chrome, Edge, Firefox), otherwise in memory: the data then starts over at each opening.
 */
import { createMemoryApi, MemoryJournal, type PetshopApi } from 'petshop-backend-memory';
import { IdbJournal } from './idb-journal';

/** The API in the page and where its changes are kept. */
export interface InPageApi {
  readonly api: PetshopApi;
  /** `indexeddb`: the changes survive closing the page; `memory`: they start over at each opening. */
  readonly storage: 'indexeddb' | 'memory';
}

/** How long the IndexedDB probe waits (a blocked database may never answer). */
const PROBE_TIMEOUT_MS = 5000;

/** The journal in IndexedDB, if the browser opens it here (reading the server secret is the probe); otherwise `undefined`. */
async function idbJournal(): Promise<{ journal: IdbJournal; secret: Uint8Array } | undefined> {
  try {
    // reading `indexedDB` itself may throw where storage is blocked
    if (typeof indexedDB === 'undefined') return undefined;
    const journal = new IdbJournal();
    const secret = await Promise.race([
      journal.secret(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('IndexedDB did not answer.')), PROBE_TIMEOUT_MS)),
    ]);
    return { journal, secret };
  } catch (caught) {
    console.warn('[pet shop] IndexedDB unavailable here; the data stays in memory and starts over at each opening.', caught);
    return undefined;
  }
}

/**
 * Builds the API for the page and waits for its data. The server secret (what signs the file addresses and the
 * sessions' address keys) is kept in IndexedDB next to the journal, as in the worker; in memory it is random at each
 * opening, as are the data.
 */
export async function createInPageApi(): Promise<InPageApi> {
  const stored = await idbJournal();
  const api = stored ? createMemoryApi({ journal: stored.journal, secret: stored.secret }) : createMemoryApi({ journal: new MemoryJournal() });
  await api.server.ready();
  return { api, storage: stored ? 'indexeddb' : 'memory' };
}
