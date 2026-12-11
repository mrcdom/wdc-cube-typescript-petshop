/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Service worker entry: assembles the application (the business package's `createApi` over the in-memory
 * `MemoryBackend`, journal in IndexedDB) and serves `<scope>api/...` with it, and takes over the already open pages on activation. Each request is served inside the transaction
 * service's `exclusive()` (see `MemoryBackend.serve`). The base is built on the first call (and again when the
 * browser shuts down and reopens the worker). The worker types are local (structural), so the file also
 * compiles in the renderer, which uses the DOM libraries.
 */
import { createApi } from 'petshop-backend-resources';
import { MemoryBackend } from 'petshop-backend-memory';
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
const api = createApi(new MemoryBackend({ journal: new IdbJournal() }));

worker.addEventListener('install', () => {
  void worker.skipWaiting();
});

worker.addEventListener('activate', (event) => {
  // builds the base already on activation, so the first call does not wait
  (event as ExtendableEventLike).waitUntil(Promise.all([worker.clients.claim(), api.backend.ready()]));
});

worker.addEventListener('fetch', (event) => {
  const fetchEvent = event as FetchEventLike;
  const url = new URL(fetchEvent.request.url);
  const base = new URL('api/', worker.registration.scope);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  fetchEvent.respondWith(api.handle(fetchEvent.request, { base: base.pathname }));
});
