/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /session` — a sessão do token (a volta ao aplicativo, F5; reler depois de mudar a unidade ou o usuário).
 * Token ausente ou vencido: `RestErrors.Session` (401).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { UserSession } from './session_types';

/** A sessão do token. */
export class SessionGet extends RestAction<SessionGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/session' };

  protected override decode(reply: RestReply): SessionGet.Outcome {
    return this.decoded(reply, { session: reply.body as UserSession });
  }

  override encode(outcome: SessionGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.session };
  }
}

export namespace SessionGet {
  export interface Outcome extends RestOutcome {
    session: UserSession;
  }
}
