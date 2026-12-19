/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /session/recover` on the server: the demo only checks that a login was sent (204).
 */
import { SessionRecover } from 'petshop-shared-api';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class SessionRecoverImpl extends ApiImpl<SessionRecover> {
  constructor() {
    super(SessionRecover);
  }

  async execute(action: SessionRecover, _session: ServerSession): Promise<SessionRecover.Outcome> {
    const login = action.fields['login'];
    if (typeof login !== 'string' || !login.trim()) throw fail(SessionRecover.Errors.LoginRequired, 'session.loginRequired');
    return action.outcome({}, 204);
  }
}
