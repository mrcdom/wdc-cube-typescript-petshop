/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The server-side session: what a Resource receives in `run(session)`. It is the actions' `Session` (token and
 * language, read from the request headers) plus the already validated user (by the worker route or the Nest guard)
 * and the demo clock. The dependencies (data, server) are not here: they go into the Resource constructor.
 */
import type { Session, User } from 'petshop-shared-api';
import { negotiate, Translator } from '../i18n/i18n';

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

  constructor(
    headers: SessionHeaders,
    /** The token's user; `null` in public actions. */
    readonly user: User | null,
    readonly clock: ServerClock,
  ) {
    const authorization = headers.authorization ?? '';
    this.token = authorization.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : undefined;
    this.i18n = Translator.of(negotiate(headers.acceptLanguage));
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
