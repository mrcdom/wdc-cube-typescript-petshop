/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * How an action's field travels (`codecs/`): the client turns the typed value into what goes in the request
 * (`encode`), the server turns what came back into the typed value (`decode`), or fails with a `ParamError` (the
 * structured error and the message key, which the server translates into the request's language).
 *
 * - `ParamCodec` — a path or query parameter (text);
 * - `BodyCodec` — the whole body (JSON, or the text as it came);
 * - `PartCodec` — the parts of a `multipart/form-data` body (files).
 */
import type { RestErrorDef } from './rest_error';

/** Where a parameter came from (the error of an id depends on it: 404 in the path, 400 in the query). */
export type ParamLocation = 'path' | 'query';

/** A path or query parameter. */
export interface ParamCodec<T> {
  /** Client: the value → the text that travels; `undefined`: not sent. */
  encode(value: T): string | undefined;
  /**
   * Server: the texts that came under the name (the path's one; the query's every repetition, in order) → the value;
   * `undefined`: absent (the field keeps its initial value). A wrong format throws `ParamError`.
   */
  decode(texts: readonly string[], name: string, location: ParamLocation): T | undefined;
}

/** The request body. */
export interface BodyCodec<T> {
  /** Client: the value → the body (JSON value or text; the `HttpClient` serializes it). */
  encode(value: T): unknown;
  /**
   * Server: the body as the transport delivered it (parsed JSON, `BAD_JSON`, `FormData`, `BAD_FORM`, text or
   * `undefined`) → the value. A wrong shape throws `ParamError`.
   */
  decode(body: unknown): T | undefined;
  /** The server reads a non-`multipart` body as the text that came, whatever its `Content-Type` (the CSV spreadsheet). */
  readonly text?: boolean;
}

/** A file attached to a `multipart/form-data` body. */
export interface Upload {
  readonly content: Blob;
  /** The file name. */
  readonly name: string;
}

/** Parts of a `multipart/form-data` body under one name. */
export interface PartCodec<T> {
  /** Client: the value → the parts to append (none: the body is not a form because of it). */
  encode(value: T): readonly Upload[];
  /** Server: the body (a `FormData` or not) → the value; a wrong shape throws `ParamError`. */
  decode(body: unknown, name: string): T | undefined;
}

/** Marker for a body that is not valid JSON (the worker and Nest put it in place of the body). */
export const BAD_JSON: unique symbol = Symbol('BAD_JSON');

/** Marker for a `multipart/form-data` body that could not be read. */
export const BAD_FORM: unique symbol = Symbol('BAD_FORM');

/**
 * A parameter that did not decode: the structured error, the message key (in the server's catalog) and its values. The
 * server turns it into the response in the request's language, when the implementation reads the field.
 */
export class ParamError extends Error {
  constructor(
    readonly definition: RestErrorDef,
    readonly key: string,
    readonly values?: Readonly<Record<string, string | number>>,
  ) {
    super(key);
    this.name = 'ParamError';
  }
}
