/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /session` — log in with login and password. Public. Returns the session with a new token.
 *
 *   const { session } = await new SessionCreate().login('ana').password('petshop').run({ locale: 'pt-BR' });
 */
import { RestAction } from '../rest_action';
import { type RestOutcome, type RestProfiles, type RestReply, type RestResponse, type RestRoute } from '../rest_types';
import { restError } from '../rest_error';
import { SessionErrors, type SignInRequest, type UserSession } from './session_types';

/** Log in. */
export class SessionCreate extends RestAction<SessionCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/session' };
  static override readonly profiles: RestProfiles = 'public';

  /** Both fields at once (replaces the body). */
  fields(fields: SessionCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Login (the server ignores case and surrounding spaces). */
  login(login: string): this {
    return this.bodyField('login', login);
  }

  /** Password. */
  password(password: string): this {
    return this.bodyField('password', password);
  }

  protected override decode(reply: RestReply): SessionCreate.Outcome {
    return this.decoded(reply, { session: reply.body as UserSession });
  }

  override encode(outcome: SessionCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.session };
  }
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
