/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /session` — log in with login and password. Public. Returns the session with a new token.
 *
 *   const { session } = await new SessionCreate({ fields: { login: 'ana', password: 'petshop' } }).run({ locale: 'pt-BR' });
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { lenient } from '../codecs/index';
import { type RestOutcome, type RestProfiles, type RestRoute } from '../rest_types';
import { restError } from '../rest_error';
import { SessionErrors, type SignInRequest, type UserSession } from './session_types';

/** Log in. */
export class SessionCreate extends RestAction<SessionCreate.Outcome, SessionCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/session' };
  static override readonly profiles: RestProfiles = 'public';
  static override readonly reply: Reply<SessionCreate.Outcome> = Reply.body('session');

  // prettier-ignore
  /** Login (case and surrounding spaces ignored) and password. */
  @body(lenient) fields!: SessionCreate.Fields;
}

export namespace SessionCreate {
  /** The request body. */
  export type Fields = SignInRequest;

  export interface Outcome extends RestOutcome {
    /** The open session (with the token to keep). */
    session: UserSession;
  }

  export const Errors = {
    /** The login or the password is missing. */
    CredentialsRequired: SessionErrors.CredentialsRequired,
    /** Login or password do not match. */
    CredentialsInvalid: restError(401, 'credentials', 'session.credentials_invalid', 'login or password do not match'),
  } as const;
}
