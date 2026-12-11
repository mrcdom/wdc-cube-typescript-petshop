/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /users/:id` — changes a user. The manager changes anyone (name, profile, units, password); the others,
 * only themselves (name and password). Nobody changes their own profile. Returns the saved user.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { UnitErrors, type User, type UserDraft } from './unit_types';

/** Changes a user. */
export class UserUpdate extends RestAction<UserUpdate.Outcome, UserUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/users/:id' };
  static override readonly reply: Reply<UserUpdate.Outcome> = Reply.body('user');

  // prettier-ignore
  /** The user. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to save (absent ones stay as they are; `login` is ignored). */
  @body(object)   fields!: UserUpdate.Fields;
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
