/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /session/recover` — request password recovery (simulated: the demo only checks that a login
 * came). Public. 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SessionErrors } from './session_types';

/** Recover the password. */
export class SessionRecover extends RestAction<SessionRecover.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/session/recover' };
  static override readonly profiles: RestProfiles = 'public';

  /** The login of whoever forgot the password. */
  login(login: string): this {
    return this.bodyField('login', login);
  }

  /** The whole body (replaces whatever is there). */
  fields(fields: SessionRecover.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): SessionRecover.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: SessionRecover.Outcome): RestResponse {
    return { status: outcome.status };
  }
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
