/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /session` on the server: the token's session (the user was already validated by the router or the guard).
 */
import { SessionGet } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { sessionOf } from './session_mapping';

export class SessionGetResource extends SessionGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SessionGet.Outcome> {
    return this.outcome({ session: await sessionOf(this.deps.repo, this.deps.server.secret, session.currentUser, session.token ?? '') });
  }
}
