/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The API in the page (the disk build, `file://`): `fetch` of an address under the API base goes to the in-page
 * router instead of the network, and so does the page's own map file, which `fetch` cannot read from the disk.
 * Everything else goes to the browser's `fetch` unchanged. The presentation keeps its relative addresses
 * (`./api/...`): it does not know where the API runs.
 */
import { createInPageApi, type InPageApi } from 'petshop-backend-worker/in-page-api';
import { databaseImage, pgliteArtifacts } from './browser-files';
import { pageFile } from './page-files';

/** The made-up origin of the requests handed to the router (it reads the path of an ordinary URL). */
const VIRTUAL_ORIGIN = 'http://petshop.local';
const ROUTER_BASE = '/api/';

/** The API in the page, as the bridges (images, links) use it. */
export interface PageApi {
  /** Whether an address (relative to the page or absolute) is under the API base. */
  owns(address: string): boolean;
  /** Answers a request under the API base. */
  fetch(address: string, init?: RequestInit): Promise<Response>;
  /** Where the data is kept. */
  readonly storage: InPageApi['storage'];
  /** Closes the database for good (another tab takes it over): the API answers no more. */
  close(): Promise<void>;
}

function addressOf(input: RequestInfo | URL): string {
  return typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
}

/**
 * Starts the API in the page and routes `fetch` to it.
 *
 * @param apiBase - the API base as the presentation uses it (`HttpClient.baseUrl`, e.g. `./api`).
 */
export async function startPageApi(apiBase: string): Promise<PageApi> {
  const { api, storage, close } = await createInPageApi({ artifacts: pgliteArtifacts, image: databaseImage });
  const root = new URL(`${apiBase.replace(/\/$/, '')}/`, document.baseURI).href;
  const resolve = (address: string) => new URL(address, document.baseURI).href;
  const owns = (address: string) => resolve(address).startsWith(root);

  let closed = false;
  const routed = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    // another tab took the database over: this one answers nothing more (the notice covers the page)
    if (closed) return Promise.resolve(new Response(null, { status: 503 }));
    const url = `${VIRTUAL_ORIGIN}${ROUTER_BASE}${resolve(addressOf(input)).slice(root.length)}`;
    const request = input instanceof Request ? new Request(url, input) : new Request(url, init);
    if (request.method !== 'GET' && request.method !== 'HEAD') writes.forEach((listener) => listener());
    return api.handle(request, { base: ROUTER_BASE });
  };

  const nativeFetch = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const address = addressOf(input);
    if (owns(address)) return routed(input, init);
    const file = pageFile(resolve(address).slice(new URL('./', document.baseURI).href.length));
    return file ? Promise.resolve(file) : nativeFetch(input, init);
  };

  return {
    owns,
    fetch: routed,
    storage,
    close: () => {
      closed = true;
      return close();
    },
  };
}

const writes = new Set<() => void>();

/** Called before each write sent to the API (whoever keeps copies of its answers drops them). */
export function onApiWrite(listener: () => void): void {
  writes.add(listener);
}
