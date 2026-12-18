/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The server-side session: what an action's implementation (`ApiImpl`) receives in `execute(action, session)`. It is
 * the actions' `Session` (token and language, read from the request headers) plus the already validated user (by the
 * worker route or the Nest guard) and the call's context: the repo opened for the request (language, clock, user,
 * its transaction) and the server. An action the server's own code runs with it (`new XxxVerb(…).run(session)`) runs
 * in the process, in that same context.
 */
import type { Session, User } from 'petshop-shared-api';
import type { PetshopRepo } from 'petshop-backend-domain';
import { negotiate, Translator } from '../i18n/i18n';
import type { ResourceDeps } from './resource';
import type { Server } from '../server';

/** The demo clock (the `Server` has it). */
export interface ServerClock {
  /** Today's date (`YYYY-MM-DD`). */
  today(): string;
  /** Now (`YYYY-MM-DDTHH:MM`). */
  now(): string;
}

/** The headers the session needs. */
export interface SessionHeaders {
  authorization?: string | null | undefined;
  acceptLanguage?: string | null | undefined;
}

/** The session of a request, on the server. */
export class ServerSession implements Session {
  /** Token (`Authorization: Bearer <token>`), if present. */
  readonly token: string | undefined;
  /** The request language: messages and documents generated for the person. */
  readonly i18n: Translator;

  /** The repo opened for the request: repositories, transactions and files, in its context. */
  readonly repo: PetshopRepo;
  /** The server: the demo clock, slow tasks, signed file addresses. */
  readonly server: Server;

  constructor(
    headers: SessionHeaders,
    /** The token's user; `null` in public actions. */
    readonly user: User | null,
    deps: ResourceDeps,
  ) {
    this.repo = deps.repo;
    this.server = deps.server;
    const authorization = headers.authorization ?? '';
    this.token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : undefined;
    this.i18n = Translator.of(negotiate(headers.acceptLanguage));
  }

  /**
   * The same session over a repo opened anew in the same context: what the backend reads from now on (a search side
   * found out of reach: SQL). The run of a read again (`ApiImpl.run`).
   */
  reopened(): ServerSession {
    const headers = { authorization: this.token === undefined ? null : `Bearer ${this.token}`, acceptLanguage: this.locale };
    return new ServerSession(headers, this.user, { repo: this.server.backend.open(this.repo.context), server: this.server });
  }

  /** The demo clock. */
  get clock(): ServerClock {
    return this.server;
  }

  get locale(): string {
    return this.i18n.locale;
  }

  /** The authenticated user. A public action has none: a programming error, not a request error. */
  get currentUser(): User {
    if (!this.user) throw new Error('action without a user: is it public (profiles = "public")?');
    return this.user;
  }
}
