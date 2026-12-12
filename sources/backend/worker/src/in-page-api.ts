/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The API run inside the page itself, for the self-contained version opened from the disk (`file://`), where there is
 * no service worker: the same host as the worker (`browser-host.ts`), with PGlite's files and the ready database
 * handed over by the page (they travel inside its script: `fetch` does not read files from `file://`). The database
 * in IndexedDB when the browser allows it for local files (Chrome, Edge, Firefox), otherwise in memory: the data then
 * starts over at each opening.
 *
 * Two tabs cannot hold the same PGlite database: the page decides which tab holds it (see the disk build) and closes
 * the API when another one takes over.
 */
import type { PetshopApi } from 'petshop-backend-business';
import { BrowserMeta } from './browser-meta';
import type { PgliteArtifacts } from './browser-database';
import { createBrowserHost } from './browser-host';

export type { PgliteArtifacts } from './browser-database';

/** The API in the page and where its data is kept. */
export interface InPageApi {
  readonly api: PetshopApi;
  /** `indexeddb`: the changes survive closing the page; `memory`: they start over at each opening. */
  readonly storage: 'indexeddb' | 'memory';
  /** Closes the database for good (another tab takes it over). */
  close(): Promise<void>;
}

/** What the page hands over: PGlite's files and the ready database. */
export interface InPageApiOptions {
  readonly artifacts: () => Promise<PgliteArtifacts>;
  readonly image: () => Promise<Blob>;
}

/** How long the IndexedDB probe waits (a blocked database may never answer). */
const PROBE_TIMEOUT_MS = 5000;

/** The host's store in IndexedDB, if the browser opens it here (reading the server secret is the probe); otherwise `undefined`. */
async function idbMeta(): Promise<{ meta: BrowserMeta; secret: Uint8Array } | undefined> {
  try {
    // reading `indexedDB` itself may throw where storage is blocked
    if (typeof indexedDB === 'undefined') return undefined;
    const meta = new BrowserMeta();
    const secret = await Promise.race([
      meta.secret(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('IndexedDB did not answer.')), PROBE_TIMEOUT_MS)),
    ]);
    return { meta, secret };
  } catch (caught) {
    console.warn('[pet shop] IndexedDB unavailable here; the data stays in memory and starts over at each opening.', caught);
    return undefined;
  }
}

/**
 * Builds the API for the page and waits for its database. The server secret (what signs the file addresses and the
 * sessions' address keys) is kept in IndexedDB, as in the worker; in memory it is random at each opening, as are the
 * data.
 */
export async function createInPageApi(options: InPageApiOptions): Promise<InPageApi> {
  const stored = await idbMeta();
  const host = createBrowserHost({ ...options, meta: stored?.meta, ...(stored && { secret: stored.secret }) });
  await host.api.server.ready();
  return { api: host.api, storage: stored ? 'indexeddb' : 'memory', close: () => host.close() };
}
