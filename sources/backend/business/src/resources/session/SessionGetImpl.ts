/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /session` on the server: the token's session (the user was already validated by the router or the guard).
 */
import { SessionGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { sessionOf } from './session_mapping';

export class SessionGetImpl extends ApiImpl<SessionGet> {
  constructor() {
    super(SessionGet);
  }

  async execute(action: SessionGet, session: ServerSession): Promise<SessionGet.Outcome> {
    return action.outcome({ session: await sessionOf(session.repo, session.server.secret, session.currentUser, session.token ?? '') });
  }
}
