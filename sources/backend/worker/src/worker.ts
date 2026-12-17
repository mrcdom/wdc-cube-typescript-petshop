/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Service worker entry: serves `<scope>api/...` with the pet shop API in the browser (`browser-host.ts`: the server's
 * router and SQL repositories over PGlite in IndexedDB), and takes over the already open pages on activation. One
 * database for every tab of the site: they all go through the worker.
 *
 * The database opens on activation (so the first request does not wait for it) and again whenever the browser starts
 * the worker after stopping it when idle: the first request after that waits for PGlite to read the database back from
 * IndexedDB. PGlite's files and the ready database (`BrowserFiles`) are fetched from the site, next to the worker; the
 * application's build says where they are. The worker types are local (structural), so the file also compiles in the
 * renderer, which uses the DOM libraries.
 */
import { BrowserMeta } from './browser-meta';
import type { PgliteArtifacts } from './browser-database';
import { createBrowserHost } from './browser-host';

/** Where the service worker finds PGlite's files and the ready database: addresses relative to its scope. */
export interface BrowserFiles {
  /** The ready database (`dumpDataDir`, gzip). */
  readonly image: string;
  /** PGlite's WebAssembly module. */
  readonly pgliteWasm: string;
  /** The `initdb` WebAssembly module (PGlite asks for it, but a database made from the image never runs it). */
  readonly initdbWasm: string;
  /** PGlite's file system bundle (`pglite.data`). */
  readonly fsBundle: string;
  /** The `pg_trgm` extension's bundle (`pg_trgm.tar.gz`). */
  readonly trigram: string;
}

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

async function fetched(url: URL): Promise<Response> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.pathname}: HTTP ${response.status}`);
  return response;
}

/** A WebAssembly module, compiled while it downloads (where the server sends it as `application/wasm`). */
async function wasm(url: URL): Promise<WebAssembly.Module> {
  const response = await fetched(url);
  if (response.headers.get('Content-Type')?.startsWith('application/wasm')) return WebAssembly.compileStreaming(response);
  return WebAssembly.compile(await response.arrayBuffer());
}

/** Starts the service worker (call it once, at the top of the worker's script). */
export function startServiceWorker(files: BrowserFiles): void {
  const worker = globalThis as unknown as WorkerScopeLike;
  const at = (file: string) => new URL(file, worker.registration.scope);
  const meta = new BrowserMeta();
  const host = createBrowserHost({
    meta,
    image: async () => (await fetched(at(files.image))).blob(),
    artifacts: async (): Promise<PgliteArtifacts> => {
      const [pgliteWasmModule, initdbWasmModule, fsBundle] = await Promise.all([
        wasm(at(files.pgliteWasm)),
        wasm(at(files.initdbWasm)),
        fetched(at(files.fsBundle)).then((response) => response.blob()),
      ]);
      // the extension's bundle is fetched by PGlite itself, from its address
      return { pgliteWasmModule, initdbWasmModule, fsBundle, trigram: at(files.trigram) };
    },
    // the secret of what the server signs: kept in IndexedDB, so it survives the browser shutting the worker down
    secret: () => meta.secret(),
  });

  worker.addEventListener('install', () => {
    void worker.skipWaiting();
  });

  worker.addEventListener('activate', (event) => {
    // opens the database already on activation, so the first call does not wait
    (event as ExtendableEventLike).waitUntil(Promise.all([worker.clients.claim(), host.api.server.ready()]));
  });

  worker.addEventListener('fetch', (event) => {
    const fetchEvent = event as FetchEventLike;
    const url = new URL(fetchEvent.request.url);
    const base = at('api/');
    if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
    fetchEvent.respondWith(host.api.handle(fetchEvent.request, { base: base.pathname }));
  });
}
