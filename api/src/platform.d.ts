/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O pedaço da Fetch API que a `api/` usa, declarado à mão: o pacote compila sem a biblioteca do DOM (nada de
 * `document`, `window`...) e sem os tipos do Node, e roda onde há `fetch` (navegador, service worker, Node 18+).
 * Este arquivo só existe na compilação da `api/` (não vai para lib/); quem consome o pacote tem as declarações
 * completas da sua plataforma, que são compatíveis com estas.
 */

interface Blob {
  readonly size: number;
  readonly type: string;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}

declare var Blob: {
  prototype: Blob;
  new (parts?: readonly (string | ArrayBuffer | ArrayBufferView | Blob)[], options?: { type?: string }): Blob;
};

interface FormData {
  append(name: string, value: string | Blob, fileName?: string): void;
  get(name: string): string | Blob | null;
  getAll(name: string): (string | Blob)[];
}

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
