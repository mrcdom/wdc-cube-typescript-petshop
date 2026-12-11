/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Responses and errors in the contract's format (`{ code, message }`).
 */
import type { RestErrorBody } from 'petshop-shared-api';
import { msg, Translator, type MessageKey, type MessageValue, type Msg } from './i18n/i18n';
import type { Messages } from './i18n/messages/pt-BR';

/** JSON response. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

/** 201 response with the created record. */
export function created(body: unknown): Response {
  return json(body, 201);
}

/** Response without a body. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** Error response. */
export function failure(status: number, code: string, message: string, reason?: string): Response {
  const body: RestErrorBody = { code, message, ...(reason !== undefined && { reason }) };
  return json(body, status);
}

/** Text response (HTML, SVG, CSV). Generated images may be cached. */
export function text(body: string, type: string, cache = false): Response {
  return new Response(body, {
    headers: { 'Content-Type': `${type}; charset=utf-8`, ...(cache && { 'Cache-Control': 'public, max-age=86400' }) },
  });
}

/**
 * Error that becomes a `{ code, message, reason? }` response with the status; the message is translated into the
 * request language. The `reason` comes from the declared error definition (`fail(def, key)`); generic errors have none.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly msg: Msg,
    readonly reason?: string,
  ) {
    // the Error text (logs, debugging) stays in pt-BR
    super(Translator.of('pt-BR').t(msg));
  }
}

/** Entities with a "not found" message. */
export type Entity = keyof Messages['notFound'];

/** Resource 404. */
export const notFound = (what: Entity = 'resource'): HttpError => new HttpError(404, 'not_found', msg(`notFound.${what}`));

/** Validation 422. */
export const invalid = (key: MessageKey, values?: Record<string, MessageValue>): HttpError => new HttpError(422, 'validation', msg(key, values));

/** Malformed request 400. */
export const badRequest = (key: MessageKey, values?: Record<string, MessageValue>): HttpError => new HttpError(400, 'bad_request', msg(key, values));

/** Conflict 409. */
export const conflict = (key: MessageKey, values?: Record<string, MessageValue>): HttpError => new HttpError(409, 'conflict', msg(key, values));

/** 403 for a profile without access. */
export const forbidden = (key: MessageKey = 'server.forbidden'): HttpError => new HttpError(403, 'forbidden', msg(key));

/** Reads the request's JSON body, or `undefined` if it is not JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
