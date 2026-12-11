/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /users` — adds a user (unique login; without a password, the demo one applies). Managers only. 201 with the
 * created user.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors, type User, type UserDraft } from './unit_types';

/** Adds a user. */
export class UserCreate extends RestAction<UserCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/users' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The user fields (`login` required here); replaces the body. */
  fields(fields: UserCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): UserCreate.Outcome {
    return this.decoded(reply, { user: reply.body as User });
  }

  override encode(outcome: UserCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.user };
  }
}

export namespace UserCreate {
  /** The request body. */
  export type Fields = UserDraft & { login: string };

  export interface Outcome extends RestOutcome {
    /** The created user (with id, initials and color). */
    user: User;
  }

  export const Errors = {
    Invalid: UnitErrors.Invalid,
    /** The login already belongs to another user. */
    LoginTaken: UnitErrors.LoginTaken,
  } as const;
}
