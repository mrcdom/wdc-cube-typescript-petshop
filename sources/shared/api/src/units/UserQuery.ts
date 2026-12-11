/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /users` — the users.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { User } from './unit_types';

/** The users. */
export class UserQuery extends RestAction<UserQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/users' };

  protected override decode(reply: RestReply): UserQuery.Outcome {
    return this.decoded(reply, { users: reply.body as User[] });
  }

  override encode(outcome: UserQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.users };
  }
}

export namespace UserQuery {
  export interface Outcome extends RestOutcome {
    users: User[];
  }
}
