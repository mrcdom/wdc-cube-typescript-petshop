/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /users/:id` on the server: deletes a user without future visits, never oneself; the changed
 * password goes along (the repository's delete takes it).
 */
import { UserDelete } from 'petshop-shared-api';
import { fetchAll, UserCriteria, VisitCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { absMinutes } from 'petshop-backend-domain/util/dates';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findUser } from './unit_mapping';

const PV = ProjectionValues.INSTANCE;

export class UserDeleteImpl extends ApiImpl<UserDelete> {
  constructor() {
    super(UserDelete);
  }

  async execute(action: UserDelete, session: ServerSession): Promise<UserDelete.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo } = caller;
    const user = await findUser(caller, action.id);
    if (user.id === caller.user.id) throw fail(UserDelete.Errors.DeleteSelf, 'units.deleteSelf');
    const now = absMinutes(repo.context.now());
    // prettier-ignore
    const visits = await fetchAll(repo.visits, new VisitCriteria()
      .professionalId().eq(user.id)
      .status().ne('cancelled')
      .withProjection({ id: PV.i64, start: PV.str }));

    if (visits.some((v) => absMinutes(v.start!) > now)) throw fail(UserDelete.Errors.HasVisits, 'units.userHasVisits');
    await repo.users.delete(new UserCriteria().userId().eq(user.id));
    return action.outcome({}, 204);
  }
}
