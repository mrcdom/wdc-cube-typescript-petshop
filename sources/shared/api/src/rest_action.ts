/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the actions. An action (`UserUpdate`, `SessionCreate`...) is a class that declares its route, profiles and
 * response shape (static), its parameters as typed fields with a decorator that says how each one travels
 * (`rest_fields.ts`), and receives them in the constructor:
 *
 *   const { user } = await new UserUpdate({ id: 7, fields: { name: 'Ana' } }).run(session);
 *
 * The same class is the server's base: `UserUpdateResource extends UserUpdate` (in the core) overrides `run` to
 * act on the data instead of going to the network; the worker and Nest fill its fields from the request (each
 * field's codec converts and validates) and use its route, profiles and `encode`. The Resource reads only its fields.
 */
import { HttpClient } from './http/HttpClient';
import { fieldsInOrder, keepInit } from './rest_fields';
import type { OutcomeFields, Reply } from './rest_reply';
import type { RestAccept, RestOutcome, RestProfiles, RestReply, RestRequest, RestResponse, RestRoute, Session } from './rest_types';

/** Value of a query parameter (`undefined` is not sent; a list repeats the name). */
export type QueryValue = string | number | boolean | undefined | readonly (string | number)[];

/**
 * The constructor object of an action `A`: its parameter fields (the data members it declares beyond the base's),
 * all optional. `undefined` keeps the field's initial value.
 */
export type ActionInit<A> = {
  [K in Exclude<keyof A, keyof RestAction> as A[K] extends (...args: never[]) => unknown ? never : K]?: A[K] | undefined;
};

/** The class of an action (what the worker's router and Nest read from it). */
export interface RestActionClass<A extends RestAction = RestAction> {
  readonly name: string;
  readonly route: RestRoute;
  readonly profiles: RestProfiles | undefined;
  readonly accept: RestAccept;
  readonly simulated: boolean;
  readonly reply: Reply<RestOutcome> | undefined;
  readonly prototype: A;
}

const clock = (): number => (globalThis as { performance?: { now(): number } }).performance?.now() ?? Date.now();

/**
 * Base of every action. `O` is the action's Outcome; `A`, the action itself (the type of the constructor object:
 * `class ProductQuery extends RestAction<ProductQuery.Outcome, ProductQuery>`).
 */
export abstract class RestAction<O extends RestOutcome = RestOutcome, A = unknown> {
  /** Method and path (`/users/:id`). Every action declares its own. */
  declare static readonly route: RestRoute;
  /** Who may call: profiles, `'public'` (no session) or absent (any session). */
  static readonly profiles: RestProfiles | undefined = undefined;
  /** How the response is read on the client. */
  static readonly accept: RestAccept = 'json';
  /**
   * Suffers the demo's simulated latency and failures (`/_demo/config`) on the server. The images and the demo
   * controls do not.
   */
  static readonly simulated: boolean = true;
  /** The shape of the success response (`Reply.body('page')`...); absent: the action overrides `decode` and `encode`. */
  static readonly reply: Reply<any> | undefined = undefined;

  /** Path parameters (`:id`). */
  readonly pathParams: Record<string, string | number | undefined> = {};
  /** Query parameters (`?q=...`). */
  readonly queryParams: Record<string, QueryValue> = {};
  /** Request body (JSON or `FormData`). */
  body: unknown = undefined;

  /** When the action was created: on the server, the start of the execution (the Outcome's `elapsedMs`). */
  readonly #started = clock();

  /** The parameters, by name (`new ProductQuery({ search: 'food', size: 50 })`); the server fills them from the request. */
  constructor(init?: ActionInit<A>) {
    keepInit(this, init);
  }

  /** The action's class (route, profiles, accept). */
  get definition(): RestActionClass<this> {
    return this.constructor as unknown as RestActionClass<this>;
  }

  /** The built request: filled path, query, body and the expected response type. */
  request(): RestRequest {
    const { route, accept, name } = this.definition;
    const fields = fieldsInOrder(this);
    if (!fields.length) return this.#legacyRequest();
    const values = this as unknown as Record<string, unknown>;
    const path = route.path.replace(/:([a-zA-Z]+)/g, (_, param: string) => {
      const spec = fields.find((f) => f.location === 'path' && f.name === param);
      const value = spec && values[spec.key];
      const text = spec?.location === 'path' && value !== undefined ? spec.codec.encode(value) : undefined;
      if (text === undefined || text === '') throw new Error(`${name}: missing path parameter "${param}"`);
      return encodeURIComponent(text);
    });
    const query: string[] = [];
    let body: unknown = undefined;
    let form: FormData | undefined;
    for (const spec of fields) {
      const value = values[spec.key];
      if (value === undefined) continue;
      if (spec.location === 'query') {
        const text = spec.codec.encode(value);
        if (text !== undefined) query.push(`${encodeURIComponent(spec.name)}=${encodeURIComponent(text)}`);
      } else if (spec.location === 'body') {
        body = spec.codec.encode(value);
      } else if (spec.location === 'part') {
        for (const upload of spec.codec.encode(value)) (form ??= new FormData()).append(spec.name, upload.content, upload.name);
      }
    }
    if (form) body = form;
    return {
      method: route.method,
      path: query.length ? `${path}?${query.join('&')}` : path,
      ...(body !== undefined && { body }),
      accept,
    };
  }

  #legacyRequest(): RestRequest {
    const { route, accept, name } = this.definition;
    const path = route.path.replace(/:([a-zA-Z]+)/g, (_, param: string) => {
      const value = this.pathParams[param];
      if (value === undefined || value === '') throw new Error(`${name}: missing path parameter "${param}"`);
      return encodeURIComponent(String(value));
    });
    const query: string[] = [];
    for (const [key, value] of Object.entries(this.queryParams)) {
      if (value === undefined) continue;
      for (const item of Array.isArray(value) ? value : [value]) query.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(item))}`);
    }
    return {
      method: route.method,
      path: query.length ? `${path}?${query.join('&')}` : path,
      ...(this.body !== undefined && { body: this.body }),
      accept,
    };
  }

  /**
   * The request's absolute address (base of the session or of the `HttpClient` + path + query). Serves the actions the
   * browser fetches by itself (`<img src>`, download link): see `RestUrlAction`.
   */
  url(session: Session): string {
    return `${session.baseUrl ?? HttpClient.INSTANCE.baseUrl}${this.request().path}`;
  }

  /**
   * Runs: on the client, sends through `HttpClient.INSTANCE` and returns the Outcome; a failure is thrown as `RestError`.
   * On the server, the Resource overrides it (it receives the `ServerSession`).
   */
  async run(session: Session): Promise<O> {
    const reply = await HttpClient.INSTANCE.send(this.request(), session);
    return this.decode(reply);
  }

  /** Client: the success response → the Outcome (by the declared `reply`; the body and headers become fields). */
  protected decode(reply: RestReply): O {
    return this.decoded(reply, this.#reply().decode(reply) as OutcomeFields<O>);
  }

  /** Server: the Outcome → the response (the inverse of `decode`). */
  encode(outcome: O): RestResponse {
    return { status: outcome.status, ...this.#reply().encode(outcome) };
  }

  #reply(): Reply<RestOutcome> {
    const { reply, name } = this.definition;
    if (!reply) throw new Error(`${name}: no declared reply (static reply) nor decode/encode`);
    return reply;
  }

  // :: Helpers for the actions

  /** Fills a field of the JSON body (for the fluent methods that build the body field by field). */
  protected bodyField(name: string, value: unknown): this {
    if (typeof this.body !== 'object' || this.body === null) this.body = {};
    (this.body as Record<string, unknown>)[name] = value;
    return this;
  }

  /**
   * Attaches a file to the `multipart/form-data` body (the body becomes `FormData`; the `HttpClient` sends it as is). On the
   * server, the Resource receives the same `FormData` in `body`, in the worker and in Nest (`formBody`).
   */
  protected fileField(name: string, content: Blob, fileName?: string): this {
    if (!(this.body instanceof FormData)) this.body = new FormData();
    (this.body as FormData).append(name, content, fileName);
    return this;
  }

  /** A text field in the `multipart/form-data` body. */
  protected formField(name: string, value: string): this {
    if (!(this.body instanceof FormData)) this.body = new FormData();
    (this.body as FormData).append(name, value);
    return this;
  }

  /** Client: the Outcome with the given fields and the response's status and time. */
  protected decoded(reply: RestReply, fields: OutcomeFields<O>): O {
    return { ...fields, status: reply.status, elapsedMs: reply.elapsedMs } as O;
  }

  /** Server: the Outcome with the given fields, the status and the time since the action was created. */
  protected outcome(fields: OutcomeFields<O>, status = 200): O {
    return { ...fields, status, elapsedMs: Math.round(clock() - this.#started) } as O;
  }
}

/**
 * An action the client does not run: it only builds the address (`url(session)`) for the browser to fetch — an image in an
 * `<img src>`, a file in a link. On the server it is an action like the others: the Resource returns a `RestBinary`.
 *
 * The `<img>` sends no headers: the address does not carry the token. That is why these actions are public
 * (`profiles = 'public'`), like today's images and files; the language is not sent either (what the image shows
 * does not depend on it).
 */
export abstract class RestUrlAction<O extends RestOutcome = RestOutcome, A = unknown> extends RestAction<O, A> {
  static override readonly profiles: RestProfiles | undefined = 'public';
  static override readonly accept: RestAccept = 'binary';
  static override readonly simulated: boolean = false;

  /** Not run on the client: use `url(session)`. */
  override async run(_session: Session): Promise<O> {
    throw new Error(`${this.definition.name}: address action; use url(session)`);
  }

  protected override decode(_reply: RestReply): O {
    throw new Error(`${this.definition.name}: address action; use url(session)`);
  }
}
