/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /session/recover` — request password recovery (simulated: the demo only checks that a login
 * came). Public. 204.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { lenient } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import { SessionErrors } from './session_types';

/** Recover the password. */
export class SessionRecover extends RestAction<SessionRecover.Outcome, SessionRecover> {
  static override readonly route: RestRoute = { method: 'POST', path: '/session/recover' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly reply: Reply<SessionRecover.Outcome> = Reply.empty();

  // prettier-ignore
  /** The login of whoever forgot the password. */
  @body(lenient) fields!: SessionRecover.Fields;
}

export namespace SessionRecover {
  /** The request body. */
  export interface Fields {
    login: string;
  }

  export type Outcome = RestOutcome;

  export const Errors = {
    /** The login is missing. */
    LoginRequired: SessionErrors.LoginRequired,
  } as const;
}
