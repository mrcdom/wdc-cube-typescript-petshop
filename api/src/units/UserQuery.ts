/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /usuarios` — os usuários.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { User } from './unit_types';

/** Os usuários. */
export class UserQuery extends RestAction<UserQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/usuarios' };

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
