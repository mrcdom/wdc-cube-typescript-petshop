/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The slice of the Fetch API that `api/` uses, declared by hand: the package compiles without the DOM library (no
 * `document`, `window`...) and without the Node types, and runs wherever there is `fetch` (browser, service worker, Node 18+).
 * This file only exists in the compilation of `api/` (it does not go to lib/); whoever consumes the package has the complete
 * declarations of their platform, which are compatible with these.
 */

interface Blob {
  readonly size: number;
  readonly type: string;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}

// oxlint-disable-next-line eslint/no-var -- the platform's global is a property of `globalThis`, which only `var` declares (as lib.dom does)
declare var Blob: {
  prototype: Blob;
  new (parts?: readonly (string | ArrayBuffer | ArrayBufferView | Blob)[], options?: { type?: string }): Blob;
};

interface FormData {
  append(name: string, value: string | Blob, fileName?: string): void;
  get(name: string): string | Blob | null;
  getAll(name: string): (string | Blob)[];
}

// oxlint-disable-next-line eslint/no-var -- as `Blob` above
declare var FormData: {
  prototype: FormData;
  new (): FormData;
};

interface Headers {
  get(name: string): string | null;
  forEach(callback: (value: string, name: string) => void): void;
}

interface Response {
  readonly status: number;
  readonly ok: boolean;
  readonly headers: Headers;
  json(): Promise<unknown>;
  text(): Promise<string>;
  blob(): Promise<Blob>;
}

interface RequestInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string | FormData;
}

declare function fetch(input: string, init?: RequestInit): Promise<Response>;
