/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /users/:id` on the server: deletes a user without future visits, never oneself; the changed
 * password goes along.
 */
import { UserDelete } from 'petshop-shared-api';
import { fetchAll, PasswordCriteria, UserCriteria, VisitCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { absMinutes } from 'petshop-backend-domain/util/dates';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findUser } from './unit_mapping';

const PV = ProjectionValues.INSTANCE;

export class UserDeleteResource extends UserDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UserDelete.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo } = caller;
    const user = await findUser(caller, pathId(this.pathParams['id']));
    if (user.id === caller.user.id) throw fail(UserDelete.Errors.DeleteSelf, 'units.deleteSelf');
    const now = absMinutes(repo.context.now());
    const active = new VisitCriteria().professionalId().eq(user.id).status().ne('cancelled').withProjection({ id: PV.i64, start: PV.str });
    const visits = await fetchAll(repo.visits, active);
    if (visits.some((v) => absMinutes(v.start!) > now)) throw fail(UserDelete.Errors.HasVisits, 'units.userHasVisits');
    await repo.users.delete(new UserCriteria().userId().eq(user.id));
    await repo.passwords.delete(new PasswordCriteria().userId().eq(user.id));
    return this.outcome({}, 204);
  }
}
