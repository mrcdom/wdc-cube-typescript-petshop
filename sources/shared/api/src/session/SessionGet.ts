/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /session` — the token's session (returning to the app, F5; reread after changing the unit or the user).
 * Missing or expired token: `RestErrors.Session` (401).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { UserSession } from './session_types';

/** The token's session. */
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
