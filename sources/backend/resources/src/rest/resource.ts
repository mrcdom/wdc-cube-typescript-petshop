/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The Resources infrastructure (`XxxVerbResource extends XxxVerb`), shared by the worker and Nest:
 *
 * - `ResourceDeps` — the dependencies every Resource receives in its constructor (the data in the request context
 *   and the server: clock, slow tasks);
 * - `ResourceClass` — the class of a Resource: the route and the profiles are inherited from the action;
 * - input helpers (`objectBody`, `lenientBody`, `pathId`) with the usual responses (400, 404);
 * - `fail(def, key)` — throws a structured action error with the message translated into the request language;
 * - `responseOf` — the `RestResponse` from `encode` as a `Response` (JSON, no body, or a `RestBinary` file);
 * - `actionRoute` — the Resource as a route of the neutral router (the worker), in place of the `{ run(ctx) }` routes.
 */
import { FileErrors, isRestBinary, type RestAction, type RestErrorDef, type RestOutcome, type RestResponse } from 'petshop-shared-api';
import type { Profile } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';
import { badRequest, HttpError, json } from '../http';
import { msg, type MessageKey, type MessageValue } from '../i18n/i18n';
import type { Ctx, Route } from '../route';
import type { Server } from '../server';
import { ServerSession } from './server-session';

/** The dependencies of every Resource. */
export interface ResourceDeps {
  /** The data in the request context (language, clock, user): repositories, transactions and files. */
  data: PetshopData;
  /** The neutral server: clock and slow tasks. */
  server: Server;
}

/** A Resource: the action with `run` over the data. */
export type Resource<O extends RestOutcome = RestOutcome> = RestAction<O> & { run(session: ServerSession): Promise<O> };

/** The class of a Resource (route, profiles and accepted input inherited from the action). */
export interface ResourceClass<R extends Resource = Resource> {
  new (deps: ResourceDeps): R;
  readonly name: string;
  readonly route: RestAction['definition']['route'];
  readonly profiles: RestAction['definition']['profiles'];
  readonly simulated: boolean;
  /** A non-`multipart` body arrives as the text that came, regardless of `Content-Type` (the CSV spreadsheet). */
  readonly textBody?: boolean;
}

// :: Errors

/** A structured action error, with the message (catalog key) translated into the request language and its `reason`. */
export function fail(definition: RestErrorDef, key: MessageKey, values?: Record<string, MessageValue>): HttpError {
  return new HttpError(definition.status, definition.code, msg(key, values), definition.reason);
}

// :: Input

/** Marker for a body that is not valid JSON (the worker and the Nest middleware put it in place of the body). */
export const BAD_JSON: unique symbol = Symbol('BAD_JSON');

/** Marker for a `multipart/form-data` body that could not be read. */
export const BAD_FORM: unique symbol = Symbol('BAD_FORM');

/**
 * The body as `FormData` (file upload); otherwise, 400 `request`/`files.multipart`. The worker and Nest deliver the
 * `multipart/form-data` already parsed as `FormData` (the same Fetch API object in both).
 */
export function formBody(body: unknown): FormData {
  if (!(body instanceof FormData)) throw fail(FileErrors.NotMultipart, 'files.multipart');
  return body;
}

/** The body as a JSON object; otherwise, 400 (`request.badJson` if malformed or empty, `request.notObject` for another value). */
export function objectBody(body: unknown): Record<string, unknown> {
  if (body === undefined || body === BAD_JSON) throw badRequest('request.badJson');
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw badRequest('request.notObject');
  return body as Record<string, unknown>;
}

/** The body as an object, leniently: anything that is not an object counts as empty (the missing fields decide). */
export function lenientBody(body: unknown): Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

/** Numeric id from the path; otherwise, 404 (the resource does not exist). */
export function pathId(value: string | number | undefined): number {
  const raw = String(value ?? '');
  if (!/^\d{1,9}$/.test(raw)) throw new HttpError(404, 'not_found', msg('server.notFound'));
  return Number(raw);
}

// :: Output

/** The HTTP response of an Outcome (the action's `encode`). */
export function responseOf(reply: RestResponse): Response {
  const { status, headers = {}, body } = reply;
  if (body === undefined) return new Response(null, { status, headers });
  if (isRestBinary(body)) {
    const text = typeof body.bytes === 'string';
    return new Response(body.bytes as BodyInit, {
      status,
      headers: {
        'Content-Type': text && !body.contentType.includes('charset') ? `${body.contentType}; charset=utf-8` : body.contentType,
        ...(body.fileName !== undefined && { 'Content-Disposition': `attachment; filename="${body.fileName}"` }),
        ...(body.cache && { 'Cache-Control': 'public, max-age=86400' }),
        ...headers,
      },
    });
  }
  const response = json(body, status);
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

// :: The worker: the Resource as a route of the neutral router

/** The request body as the Resource receives it: JSON as it came (or `BAD_JSON`), `FormData` (or `BAD_FORM`), or nothing. */
async function bodyOfRequest(request: Request, textBody = false): Promise<unknown> {
  if (request.method === 'GET' || request.method === 'HEAD') return undefined;
  if ((request.headers.get('Content-Type') ?? '').startsWith('multipart/form-data')) return request.formData().catch(() => BAD_FORM);
  const text = await request.text();
  if (textBody) return text;
  if (!text) return undefined;
  // plain text (the import's CSV spreadsheet): passed as it came
  if ((request.headers.get('Content-Type') ?? '').startsWith('text/')) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return BAD_JSON;
  }
}

/** Fills the action's parameter bags with what came in the request (text; the Resource validates). */
export function fillFromRequest(resource: Resource, params: Record<string, string>, query: URLSearchParams, body: unknown): void {
  Object.assign(resource.pathParams, params);
  for (const key of new Set(query.keys())) {
    const values = query.getAll(key);
    resource.queryParams[key] = values.length > 1 ? values : values[0];
  }
  resource.body = body;
}

/**
 * The Resource as a route of the neutral router: the route and the profiles come from the action (`'public'` = no
 * session); on each request, a new Resource with the dependencies, the filled parameters and the `ServerSession`
 * built from the headers and the user the router validated.
 */
export function actionRoute(Resource: ResourceClass): Route {
  const { route, profiles } = Resource;
  return {
    method: route.method,
    path: route.path,
    auth: profiles !== 'public',
    simulate: Resource.simulated,
    ...(Array.isArray(profiles) && { profiles: profiles as readonly Profile[] }),
    async run(ctx: Ctx) {
      const resource = new Resource({ data: ctx.data, server: ctx.server });
      fillFromRequest(resource, ctx.params, ctx.query, await bodyOfRequest(ctx.request, Resource.textBody));
      const session = serverSessionOf(ctx);
      return responseOf(resource.encode(await resource.run(session)));
    },
  };
}

/** The `ServerSession` of a neutral router request. */
export function serverSessionOf(ctx: Ctx): ServerSession {
  const headers = ctx.request.headers;
  return new ServerSession({ authorization: headers.get('Authorization'), acceptLanguage: headers.get('Accept-Language') }, ctx.user ?? null, ctx.server);
}
