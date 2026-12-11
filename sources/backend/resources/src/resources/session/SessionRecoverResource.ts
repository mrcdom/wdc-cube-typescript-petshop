/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /session/recover` on the server: the demo only checks that a login was sent (204).
 */
import { SessionRecover } from 'petshop-shared-api';
import { fail, lenientBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class SessionRecoverResource extends SessionRecover {
  constructor(_deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SessionRecover.Outcome> {
    const login = lenientBody(this.body)['login'];
    if (typeof login !== 'string' || !login.trim()) throw fail(SessionRecover.Errors.LoginRequired, 'session.loginRequired');
    return this.outcome({}, 204);
  }
}
