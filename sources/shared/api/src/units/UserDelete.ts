/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /users/:id` — deletes a user without future visits (not oneself). Managers only. 204.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors } from './unit_types';

/** Deletes a user. */
export class UserDelete extends RestAction<UserDelete.Outcome, UserDelete> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/users/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<UserDelete.Outcome> = Reply.empty();

  // prettier-ignore
  /** The user. */
  @path('id', id) id!: number;
}

export namespace UserDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: UnitErrors.UserNotFound,
    DeleteSelf: UnitErrors.DeleteSelf,
    HasVisits: UnitErrors.HasVisits,
  } as const;
}
