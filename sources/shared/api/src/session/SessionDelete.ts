/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /session` — log out. Public (the token is stateless: logging out is forgetting it; the server only confirms). 204.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';

/** Log out. */
export class SessionDelete extends RestAction<SessionDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/session' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly reply: Reply<SessionDelete.Outcome> = Reply.empty();
}

export namespace SessionDelete {
  export type Outcome = RestOutcome;
}
