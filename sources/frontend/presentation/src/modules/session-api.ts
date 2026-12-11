/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Access of the root to the session on the API: reading the one of the stored token and closing it. The local token belongs to the
 * infrastructure (`HttpClient`); whoever keeps the open session is the {@link RootPresenter}.
 */
import { RestErrors, SessionDelete, SessionGet } from 'petshop-shared-api';
import type { Session } from '../domain/index';
import { apiSession, HttpClient } from '../infra/index';

/** The session of the stored token, or `undefined` (no token, or expired: then the token is forgotten). */
export async function fetchSession(): Promise<Session | undefined> {
  const session = apiSession();
  if (!session.token) return undefined;
  try {
    return (await new SessionGet().run(session)).session;
  } catch (caught) {
    if (!RestErrors.Session.is(caught)) throw caught;
    HttpClient.INSTANCE.token = undefined;
    return undefined;
  }
}

/** Closes the session on the server, if there is a token (the failure reaches the caller). */
export async function closeSession(): Promise<void> {
  const session = apiSession();
  if (session.token) await new SessionDelete().run(session);
}
