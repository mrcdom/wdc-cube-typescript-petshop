/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /users/:id` — deletes a user without future visits (not oneself). Managers only. 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors } from './unit_types';

/** Deletes a user. */
export class UserDelete extends RestAction<UserDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/users/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The user. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): UserDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: UserDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace UserDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: UnitErrors.UserNotFound,
    DeleteSelf: UnitErrors.DeleteSelf,
    HasVisits: UnitErrors.HasVisits,
  } as const;
}
