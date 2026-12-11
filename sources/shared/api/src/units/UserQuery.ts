/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /users` — the users.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { User } from './unit_types';

/** The users. */
export class UserQuery extends RestAction<UserQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/users' };
  static override readonly reply: Reply<UserQuery.Outcome> = Reply.body('users');
}

export namespace UserQuery {
  export interface Outcome extends RestOutcome {
    users: User[];
  }
}
