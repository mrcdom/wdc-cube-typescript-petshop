/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Entrada do service worker: atende `<escopo>api/...` com o roteador do núcleo sobre os dados em memória (diário
 * no IndexedDB), e assume as páginas já abertas ao ativar. Cada pedido é atendido dentro de `exclusive()` do
 * serviço de transações (ver `MemoryBackend.serve`). A base é montada na 1ª chamada (e de novo quando o
 * navegador encerra e reabre o worker). Os tipos do worker são locais (estruturais), para o arquivo
 * compilar também no renderer, que usa as bibliotecas do DOM.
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
const api = createMemoryApi({ journal: new IdbJournal() });

worker.addEventListener('install', () => {
  void worker.skipWaiting();
});

worker.addEventListener('activate', (event) => {
  // gera a base já na ativação, para a 1ª chamada não esperar
  (event as ExtendableEventLike).waitUntil(Promise.all([worker.clients.claim(), api.backend.ready()]));
});

worker.addEventListener('fetch', (event) => {
  const fetchEvent = event as FetchEventLike;
  const url = new URL(fetchEvent.request.url);
  const base = new URL('api/', worker.registration.scope);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  fetchEvent.respondWith(api.handle(fetchEvent.request, { base: base.pathname }));
});
