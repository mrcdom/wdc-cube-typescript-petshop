/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The neutral server: handles requests through the routes over a backend (`PetshopBackend`), simulates latency and
 * failures and keeps the slow tasks (import, payment authorization). It does not know where the data lives.
 *
 * One transaction per request: `dispatch` runs every non-GET route inside `repo.transactions.required(...)`. A
 * request's writes are atomic: an error midway (including a validation `HttpError`) undoes everything the request
 * wrote; the commit reaches the backend's storage (PostgreSQL; in the browser, PGlite's IndexedDB) before the response
 * goes out. GET does not open a transaction (it only reads).
 */
import type { User } from 'petshop-shared-api';
import type { RepoContext } from 'petshop-backend-domain';
import type { PetshopBackend, PetshopRepo } from 'petshop-backend-domain';
import { failure, HttpError, json, noContent } from './http';
import { negotiate, Translator, type Msg } from './i18n/i18n';
import type { CompiledRoute, Ctx } from './route';
import { userIdOfToken } from './resources/session/credentials';
import { userById } from './resources/shared-data/user_rows';
import { localNow } from 'petshop-backend-domain/util/dates';
import { ServerSecret, type SecretSource } from './rest/server-secret';
import { FileUrls } from './resources/files/file_urls';

/** Slow task, tracked through `GET /tasks/:id`. */
export interface Task {
  id: number;
  kind: string;
  /** Start instant (ms). */
  startedAt: number;
  /** Simulated duration (ms). */
  duration: number;
  /** Result delivered at the end. */
  result: unknown;
  /** Failure message (the task ends with an error), translated into the language of whoever asks. */
  error?: Msg;
}

/** Server options. */
export interface ServerOptions {
  /** Today's date (`YYYY-MM-DD`); default: the local clock. */
  today?: () => string;
  /** Now (`YYYY-MM-DDTHH:MM`) for new records; default: the local clock. */
  now?: () => string;
  /** Wait (ms); tests replace it with a no-op wait. */
  sleep?: (ms: number) => Promise<void>;
  /** Clock in ms (tasks). */
  clock?: () => number;
  /**
   * The secret of what the server signs (file addresses, the sessions' address keys); default: random per process.
   * Never sent to the client.
   */
  secret?: SecretSource;
}

/** The server. */
export class Server {
  readonly tasks = new Map<number, Task>();
  #taskSeq = 0;
  readonly #options: ServerOptions;
  #routes: CompiledRoute[] = [];
  /** The secret of what the server signs (see `ServerSecret`). */
  readonly secret: ServerSecret;
  /** The signed file addresses (see `FileUrls`). */
  readonly fileUrls: FileUrls;

  constructor(
    readonly backend: PetshopBackend,
    options: ServerOptions = {},
  ) {
    this.#options = options;
    this.secret = new ServerSecret(options.secret);
    this.fileUrls = new FileUrls(this.secret, () => this.clock());
  }

  /** The data and the secret ready: awaited before the first request. */
  async ready(): Promise<void> {
    await Promise.all([this.backend.ready(), this.secret.ready()]);
  }

  /** Installs the routes (the router does this). */
  setRoutes(routes: CompiledRoute[]): void {
    this.#routes = routes;
  }

  /** Today's date. */
  today(): string {
    return this.#options.today?.() ?? localNow().slice(0, 10);
  }

  /** Now, for new records. */
  now(): string {
    return this.#options.now?.() ?? localNow();
  }

  /** Clock in ms. */
  clock(): number {
    return this.#options.clock?.() ?? Date.now();
  }

  /** Creates a slow task. */
  startTask(kind: string, duration: number, result: unknown, error?: Msg): Task {
    const task: Task = { id: ++this.#taskSeq, kind, startedAt: this.clock(), duration, result, ...(error !== undefined && { error }) };
    this.tasks.set(task.id, task);
    return task;
  }

  /** The data context of a request. */
  context(i18n: Translator, user: User | null): RepoContext {
    return { locale: i18n.locale, today: () => this.today(), now: () => this.now(), user };
  }

  /** Handles a request whose path is already relative to the API base (`/customers?...`). */
  async dispatch(request: Request, path: string): Promise<Response> {
    // the language of messages and documents: the request chooses it through `Accept-Language`
    const i18n = Translator.of(negotiate(request.headers.get('Accept-Language')));
    const route = this.#find(request.method, path);
    if (route === 'method') return failure(405, 'method_not_allowed', i18n.t('server.method', { method: request.method, path }));
    if (!route) return failure(404, 'not_found', i18n.t('server.routeNotFound', { method: request.method, path }));
    const [compiled, match] = route;
    await this.ready();
    if (compiled.simulate !== false) {
      // the wait stays outside the serving turn: concurrent requests wait together, as over the network
      const { config } = await this.backend.demo.state();
      const { latencyMin, latencyMax } = config;
      const delay = latencyMin + Math.random() * Math.max(0, latencyMax - latencyMin);
      if (delay > 0) await (this.#options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms))))(delay);
      if (config.failRate > 0 && Math.random() < config.failRate) {
        return failure(500, 'simulated_failure', i18n.t('server.simulated'));
      }
    }
    return this.backend.serve(async () => {
      const url = new URL(request.url);
      const params: Record<string, string> = {};
      compiled.names.forEach((name, i) => (params[name] = decodeURIComponent(match[i + 1]!)));
      let user: User | null = null;
      if (compiled.auth !== false) {
        user = await userOfToken(this.backend.open(this.context(i18n, null)), request);
        if (!user) return failure(401, 'session', i18n.t('server.session'));
        if (compiled.profiles && !compiled.profiles.includes(user.profile)) return failure(403, 'forbidden', i18n.t('server.forbidden'));
      }
      const repo = this.backend.open(this.context(i18n, user));
      const ctx: Ctx = { request, url, params, query: url.searchParams, repo, server: this, user: user!, i18n };
      try {
        const run = async () => compiled.run(ctx);
        const result = request.method === 'GET' ? await run() : await repo.transactions.required(run);
        if (result instanceof Response) return result;
        return result === undefined ? noContent() : json(result);
      } catch (caught) {
        if (caught instanceof HttpError) return failure(caught.status, caught.code, i18n.t(caught.msg), caught.reason);
        throw caught;
      }
    });
  }

  #find(method: string, path: string): [CompiledRoute, RegExpExecArray] | 'method' | undefined {
    let other = false;
    for (const route of this.#routes) {
      const match = route.regex.exec(path);
      if (!match) continue;
      if (route.method === method) return [route, match];
      other = true;
    }
    return other ? 'method' : undefined;
  }
}

/** The token's user (`demo.<id>.<random>`), if it exists in the database. */
export async function userOfToken(repo: PetshopRepo, request: Request): Promise<User | null> {
  const id = userIdOfToken(request.headers.get('Authorization'));
  return id === null ? null : userById(repo, id);
}
