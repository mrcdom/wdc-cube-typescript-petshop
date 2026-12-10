/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /sessao/recuperar` no servidor: a demonstração só confere que veio um login (204).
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
