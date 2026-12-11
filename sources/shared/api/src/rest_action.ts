/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The base of the actions. An action (`UserUpdate`, `SessionCreate`...) is a class that declares its route and profiles
 * (static), receives the parameters through fluent methods and knows how to convert the response into its `Outcome`:
 *
 *   const { user } = await new UserUpdate().id(7).fields({ name: 'Ana' }).run(session);
 *
 * The same class is the server's base: `UserUpdateResource extends UserUpdate` (in the core) overrides `run` to
 * act on the data instead of going to the network, and the worker and Nest use its route, profiles and `encode`.
 *
 * The parameters live in three public bags — `pathParams`, `queryParams` and `body` — that the fluent methods
 * fill. On the client, the values arrive typed (numbers, objects); on the server, the router fills the same
 * bags with what came in the request (text of the path and the query, the JSON body as it came), and the Resource validates.
 */
import { HttpClient } from './http/HttpClient';
import type { RestAccept, RestOutcome, RestProfiles, RestReply, RestRequest, RestResponse, RestRoute, Session } from './rest_types';

/** Value of a query parameter (`undefined` is not sent; a list repeats the name). */
export type QueryValue = string | number | boolean | undefined | readonly (string | number)[];

/** An Outcome's own fields (without `status` and `elapsedMs`). */
export type OutcomeFields<O extends RestOutcome> = Omit<O, keyof RestOutcome>;

/** The class of an action (what the worker's router and Nest read from it). */
export interface RestActionClass<A extends RestAction = RestAction> {
  readonly name: string;
  readonly route: RestRoute;
  readonly profiles: RestProfiles | undefined;
  readonly accept: RestAccept;
  readonly simulated: boolean;
  readonly prototype: A;
}

const clock = (): number => (globalThis as { performance?: { now(): number } }).performance?.now() ?? Date.now();

/** Base of every action. `O` is the action's Outcome. */
export abstract class RestAction<O extends RestOutcome = RestOutcome> {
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

  /** Path parameters (`:id`). */
  readonly pathParams: Record<string, string | number | undefined> = {};
  /** Query parameters (`?q=...`). */
  readonly queryParams: Record<string, QueryValue> = {};
  /** Request body (JSON or `FormData`). */
  body: unknown = undefined;

  /** When the action was created: on the server, the start of the execution (the Outcome's `elapsedMs`). */
  readonly #started = clock();

  /** The action's class (route, profiles, accept). */
  get definition(): RestActionClass<this> {
    return this.constructor as unknown as RestActionClass<this>;
  }

  /** The built request: filled path, query, body and the expected response type. */
  request(): RestRequest {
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

  /** Client: the success response → the Outcome (the body and headers become fields). */
  protected abstract decode(reply: RestReply): O;

  /** Server: the Outcome → the response (the inverse of `decode`). */
  abstract encode(outcome: O): RestResponse;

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
export abstract class RestUrlAction<O extends RestOutcome = RestOutcome> extends RestAction<O> {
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
