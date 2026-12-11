/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Service worker entry: serves `<scope>api/...` with the core's router over the in-memory data (journal in
 * IndexedDB), and takes over the already open pages on activation. Each request is served inside the transaction
 * service's `exclusive()` (see `MemoryBackend.serve`). The base is built on the first call (and again when the
 * browser shuts down and reopens the worker). The worker types are local (structural), so the file also
 * compiles in the renderer, which uses the DOM libraries.
 */
import { createMemoryApi } from 'petshop-backend-memory';
import { IdbJournal } from './idb-journal';

interface ExtendableEventLike extends Event {
  waitUntil(promise: Promise<unknown>): void;
}

interface FetchEventLike extends Event {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}

interface WorkerScopeLike {
  readonly registration: { readonly scope: string };
  readonly clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(type: 'install' | 'activate' | 'fetch', listener: (event: Event) => void): void;
}

const worker = globalThis as unknown as WorkerScopeLike;
const journal = new IdbJournal();
// the secret of what the server signs: kept in IndexedDB, so it survives the browser shutting the worker down
const api = createMemoryApi({ journal, secret: () => journal.secret() });

worker.addEventListener('install', () => {
  void worker.skipWaiting();
});

worker.addEventListener('activate', (event) => {
  // builds the base already on activation, so the first call does not wait
  (event as ExtendableEventLike).waitUntil(Promise.all([worker.clients.claim(), api.server.ready()]));
});

worker.addEventListener('fetch', (event) => {
  const fetchEvent = event as FetchEventLike;
  const url = new URL(fetchEvent.request.url);
  const base = new URL('api/', worker.registration.scope);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  fetchEvent.respondWith(api.handle(fetchEvent.request, { base: base.pathname }));
});
