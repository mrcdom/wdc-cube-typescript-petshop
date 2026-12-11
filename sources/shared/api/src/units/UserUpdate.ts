/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /users/:id` — changes a user. The manager changes anyone (name, profile, units, password); the others,
 * only themselves (name and password). Nobody changes their own profile. Returns the saved user.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { UnitErrors, type User, type UserDraft } from './unit_types';

/** Changes a user. */
export class UserUpdate extends RestAction<UserUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/users/:id' };

  /** The user. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** The fields to save (absent ones stay as they are; `login` is ignored); replaces the body. */
  fields(fields: UserUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): UserUpdate.Outcome {
    return this.decoded(reply, { user: reply.body as User });
  }

  override encode(outcome: UserUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.user };
  }
}

export namespace UserUpdate {
  /** The request body. */
  export type Fields = Partial<UserDraft>;

  export interface Outcome extends RestOutcome {
    user: User;
  }

  export const Errors = {
    NotFound: UnitErrors.UserNotFound,
    /** A non-manager tried to change another user. */
    NotYourself: UnitErrors.NotYourself,
    /** Changing one's own profile. */
    OwnProfile: UnitErrors.OwnProfile,
    Invalid: UnitErrors.Invalid,
  } as const;
}
