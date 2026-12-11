/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The Resources infrastructure (`XxxVerbResource extends XxxVerb`), shared by the worker and Nest:
 *
 * - `ResourceDeps` — the dependencies every Resource receives in its constructor (the repo in the request context
 *   and the server: clock, slow tasks);
 * - `ResourceClass` — the class of a Resource: the route and the profiles are inherited from the action;
 * - input helpers (`objectBody`, `lenientBody`, `pathId`) with the usual responses (400, 404);
 * - `fail(def, key)` — throws a structured action error with the message translated into the request language;
 * - `responseOf` — the `RestResponse` from `encode` as a `Response` (JSON, no body, or a `RestBinary` file);
 * - `actionRoute` — the Resource as a route of the neutral router (the worker), in place of the `{ run(ctx) }` routes.
 */
import {
  BAD_FORM,
  BAD_JSON,
  fieldsOf,
  FileErrors,
  isRestBinary,
  ParamError,
  type RestAction,
  type RestErrorDef,
  type RestOutcome,
  type RestResponse,
} from 'petshop-shared-api';
import type { Profile } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { badRequest, HttpError, json } from '../http';
import { msg, type MessageKey, type MessageValue } from '../i18n/i18n';
import type { Ctx, Route } from '../route';
import type { Server } from '../server';
import { ServerSession } from './server-session';

/** The dependencies of every Resource. */
export interface ResourceDeps {
  /** The repo in the request context (language, clock, user): repositories, transactions and files. */
  repo: PetshopRepo;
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

export { BAD_FORM, BAD_JSON };

/** What came in a request, as the worker and Nest deliver it. */
export interface ActionInput {
  /** A path parameter's text (`:id`). */
  path(name: string): string | undefined;
  /** Every value of a query parameter, in order (none: absent). */
  query(name: string): readonly string[];
  /** The body: parsed JSON (or `BAD_JSON`), `FormData` (or `BAD_FORM`), text, or `undefined`. */
  readonly body: unknown;
}

/** Does the action read the body as the text that came (`rawText`), whatever its `Content-Type`? */
export function readsTextBody(actionClass: object): boolean {
  return fieldsOf(actionClass).some((spec) => spec.location === 'body' && spec.codec.text === true);
}

/**
 * Fills the action's fields with what came in the request, each one through its codec. A value that does not decode
 * becomes the field's failure: the error is thrown when the Resource reads the field, so the order of the responses
 * stays the Resource's (the record exists → the body → the fields). Absent values keep the field's initial value.
 */
export function fillFromRequest(resource: Resource, input: ActionInput): void {
  const fields = resource as unknown as Record<string, unknown>;
  for (const spec of fieldsOf(resource.definition)) {
    let value: unknown;
    try {
      if (spec.location === 'path') {
        const text = input.path(spec.name);
        value = spec.codec.decode(text === undefined ? [] : [text], spec.name, 'path');
      } else if (spec.location === 'query') value = spec.codec.decode(input.query(spec.name), spec.name, 'query');
      else if (spec.location === 'body') value = spec.codec.decode(input.body);
      else value = spec.codec.decode(input.body, spec.name);
    } catch (caught) {
      if (!(caught instanceof ParamError)) throw caught;
      const error = fail(caught.definition, caught.key as MessageKey, caught.values);
      Object.defineProperty(resource, spec.key, {
        configurable: true,
        enumerable: true,
        get() {
          throw error;
        },
      });
      continue;
    }
    if (value !== undefined) fields[spec.key] = value;
  }
}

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

/** Fills the action's legacy parameter bags (actions without declared fields). */
function fillBags(resource: Resource, params: Record<string, string>, query: URLSearchParams, body: unknown): void {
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
      const resource = new Resource({ repo: ctx.repo, server: ctx.server });
      const body = await bodyOfRequest(ctx.request, Resource.textBody || readsTextBody(Resource));
      if (fieldsOf(Resource).length) fillFromRequest(resource, { path: (name) => ctx.params[name], query: (name) => ctx.query.getAll(name), body });
      else fillBags(resource, ctx.params, ctx.query, body);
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
