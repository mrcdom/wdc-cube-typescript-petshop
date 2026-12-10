/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /usuarios/:id` — um usuário. Inexistente: `UnitErrors.UserNotFound` (404).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { User } from './unit_types';

/** Um usuário. */
export class UserGet extends RestAction<UserGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/usuarios/:id' };

  /** O usuário. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): UserGet.Outcome {
    return this.decoded(reply, { user: reply.body as User });
  }

  override encode(outcome: UserGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.user };
  }
}

export namespace UserGet {
  export interface Outcome extends RestOutcome {
    user: User;
  }
}
