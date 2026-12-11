/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /session` — the token's session (returning to the app, F5; reread after changing the unit or the user).
 * Missing or expired token: `RestErrors.Session` (401).
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { UserSession } from './session_types';

/** The token's session. */
export class SessionGet extends RestAction<SessionGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/session' };
  static override readonly reply: Reply<SessionGet.Outcome> = Reply.body('session');
}

export namespace SessionGet {
  export interface Outcome extends RestOutcome {
    session: UserSession;
  }
}
