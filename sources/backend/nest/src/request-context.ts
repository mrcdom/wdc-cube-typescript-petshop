/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The context of a request, in an `AsyncLocalStorage`: the language (`Accept-Language`), the demo clock, the user
 * (set by the guard) and the repo opened in that context (`DataContext` → `PetshopRepo`). The middleware opens the
 * context; the guard completes it; controllers, filter and interceptors read it. It is what, in the worker, the
 * neutral router builds for each request.
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { createParamDecorator } from '@nestjs/common';
import type { User } from 'petshop-shared-api';
import type { DataContext, PetshopBackend, PetshopRepo } from 'petshop-backend-domain';
import type { Caller, Server, Translator } from 'petshop-backend-resources';

/** The state of a request. */
export class RequestState {
  #user: User | null = null;
  #repo: PetshopRepo;

  constructor(
    readonly i18n: Translator,
    readonly backend: PetshopBackend,
    readonly server: Server,
  ) {
    this.#repo = backend.open(this.#context(null));
  }

  #context(user: User | null): DataContext {
    return { locale: this.i18n.locale, today: () => this.server.today(), now: () => this.server.now(), user };
  }

  /** Authenticated user; `null` on public routes. */
  get user(): User | null {
    return this.#user;
  }

  /** The repositories in the request context (language, clock, user). */
  get repo(): PetshopRepo {
    return this.#repo;
  }

  /** The guard authenticated: reopens the repo with the user in the context. */
  authenticate(user: User): void {
    this.#user = user;
    this.#repo = this.backend.open(this.#context(user));
  }

  /** Who calls the core services (authenticated routes). */
  caller(): Caller {
    if (!this.#user) throw new Error('route without a user: the session guard is missing');
    return { repo: this.#repo, user: this.#user };
  }
}

const storage = new AsyncLocalStorage<RequestState>();

/** Access to the current request context. */
export const RequestContext = {
  run<T>(state: RequestState, work: () => T): T {
    return storage.run(state, work);
  },
  /** The current request state; outside a request, an error. */
  current(): RequestState {
    const state = storage.getStore();
    if (!state) throw new Error('outside a request (the RequestContextMiddleware is missing)');
    return state;
  },
  /** The current request state, if any. */
  find(): RequestState | undefined {
    return storage.getStore();
  },
};

/** Controller parameter: the caller (`{ repo, user }`) in the request context. */
export const CurrentCaller = createParamDecorator((): Caller => RequestContext.current().caller());

/** Controller parameter: the repo in the request context (public routes). */
export const CurrentRepo = createParamDecorator((): PetshopRepo => RequestContext.current().repo);
