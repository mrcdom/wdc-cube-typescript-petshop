/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /users/:id` — a user. Nonexistent: `UnitErrors.UserNotFound` (404).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { User } from './unit_types';

/** A user. */
export class UserGet extends RestAction<UserGet.Outcome, UserGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/users/:id' };
  static override readonly reply: Reply<UserGet.Outcome> = Reply.body('user');

  // prettier-ignore
  /** The user. */
  @path('id', id) id!: number;
}

export namespace UserGet {
  export interface Outcome extends RestOutcome {
    user: User;
  }
}
