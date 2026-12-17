/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * What is common to the whole API: the caller's session (`Session`), the result of an action (`RestOutcome`), the structured
 * error (`RestError` and its definitions, in `rest_error.ts`), files (`RestBinary` on the server, `RestFile` on the client),
 * pagination, sorting and slow tasks. Each subject has its own `xxx_types.ts`; each action, its own `namespace`.
 */

// :: Request

/** HTTP methods used by the API. */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** An action's route: method and path with parameters (`/users/:id`), relative to the API base. */
export interface RestRoute {
  readonly method: HttpMethod;
  readonly path: string;
}

/**
 * Who may call an action: a list of profiles, or `'public'` (no session). Absent: any open session.
 * The client does not use it; the worker and Nest enforce it (401 `session`, 403 `forbidden`).
 */
export type RestProfiles = readonly string[] | 'public';

/** How the success response is read: JSON (default), text (HTML receipt) or file (`RestFile`). */
export type RestAccept = 'json' | 'text' | 'binary';

/**
 * What is needed to run an action: the access token, the language (error messages and documents come
 * in it) and, if not the `HttpClient` default, the API base. The `HttpClient` converts it into headers. On the
 * server, the core's `ServerSession` extends this one with the already validated user and the clock.
 */
export interface Session {
  /** Access token (`Authorization: Bearer`); absent in public actions (log in, recover the password). */
  readonly token?: string | undefined;
  /** Language (`Accept-Language`): `pt-BR`, `en-US`, `it-IT`. */
  readonly locale?: string | undefined;
  /** API base (`/api`, `https://.../api`); absent: the `HttpClient`'s. */
  readonly baseUrl?: string | undefined;
}

/** The request built by an action, ready for the `HttpClient`. */
export interface RestRequest {
  readonly method: HttpMethod;
  /** Path already filled and with the query (`/users/7`, `/customers?q=ana`). */
  readonly path: string;
  /** Body: JSON (any value) or `FormData` (file upload). */
  readonly body?: unknown;
  readonly accept: RestAccept;
}

// :: Response

/**
 * What every action returns: the HTTP status and the time spent (on the client, the round trip; on the server, the execution). Each
 * action extends it with its own fields (`UserGet.Outcome.user`), including what the API sends in a header, already converted:
 * the presenter never reads an HTTP header.
 */
export interface RestOutcome {
  /** HTTP status (200, 201, 204...). */
  status: number;
  /** Time spent, in ms. */
  elapsedMs: number;
}

/** The success response as the client receives it (the `HttpClient` hands it to the action, which converts it into the Outcome). */
export interface RestReply {
  status: number;
  /** Headers, with lowercase names. */
  headers: Readonly<Record<string, string>>;
  /** Parsed JSON (or `undefined` on 204), text, or `RestFile` (according to `RestAccept`). */
  body: unknown;
  elapsedMs: number;
}

/** The response the server writes for an Outcome (the action builds it in `encode`; the worker and Nest write it). */
export interface RestResponse {
  status: number;
  /** Extra headers (Outcome fields that travel in a header). */
  headers?: Record<string, string>;
  /** JSON, or `RestBinary` (file); absent = no body. */
  body?: unknown;
}

/** File the server delivers (CSV, receipt, attachment, image): the worker and Nest write it as is. */
export interface RestBinary {
  /** The content: bytes, a text (UTF-8) or a `Blob` (a file an Outcome already carries, as a `RestFile`). */
  readonly bytes: Uint8Array | string | Blob;
  readonly contentType: string;
  /** Suggested name (`Content-Disposition: attachment`); absent = displayed inline. */
  readonly fileName?: string | undefined;
  /** May be cached (generated images). */
  readonly cache?: boolean | undefined;
}

/** Is it a `RestBinary`? (this is how the server decides between JSON and file) */
export function isRestBinary(value: unknown): value is RestBinary {
  return typeof value === 'object' && value !== null && 'bytes' in value && 'contentType' in value;
}

/** File as the client receives it (action with `accept = 'binary'`). */
export interface RestFile {
  readonly content: Blob;
  readonly contentType: string;
  readonly fileName?: string | undefined;
}

// :: Lists

/** Rows per page accepted by the API (the first is the default). */
export const PAGE_SIZES = [25, 50, 100] as const;

/** Rows per page. */
export type PageSize = (typeof PAGE_SIZES)[number];

/** A sort term. */
export interface SortTerm {
  /** Field (the resource's name in the API). */
  field: string;
  /** Descending. */
  desc: boolean;
}

/** Paged API response: `page` starting at 0. */
export interface Page<T> {
  /** Items of the page. */
  items: T[];
  /** Total of items matching the filters. */
  total: number;
  /** Page, starting at 0. */
  page: number;
  /** Items per page. */
  size: number;
}

// :: Slow tasks

/** Progress of a slow server task (`/tasks/:id`). */
export interface TaskStatus<T = unknown> {
  id: number;
  kind: string;
  /** From 0 to 1. */
  progress: number;
  done: boolean;
  /** Result, when it finished well. */
  result?: T;
  /** Failure message, when the task finished with an error. */
  error?: string;
}

/** Response of whoever starts a slow task (202). */
export interface TaskStarted {
  taskId: number;
}
