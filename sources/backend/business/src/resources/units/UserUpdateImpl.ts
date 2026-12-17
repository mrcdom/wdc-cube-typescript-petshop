/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /users/:id` on the server: the manager changes anyone (name, profile, units, password); the others, only
 * themselves (name and password). The rule of who changes whom depends on the data (the target), so it lives here,
 * not in the action's profiles.
 */
import { PROFILES, UserUpdate } from 'petshop-shared-api';
import { initialsOf } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { oneOf, str } from '../../validate';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { passwordHash } from '../session/credentials';
import { userBeanOf } from '../shared-data';
import { savePassword } from './password_write';
import { findUser, readPassword, readUnitIds } from './unit_mapping';

const PV = ProjectionValues.INSTANCE;

export class UserUpdateImpl extends ApiImpl<UserUpdate> {
  constructor() {
    super(UserUpdate);
  }

  async execute(action: UserUpdate, session: ServerSession): Promise<UserUpdate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo } = caller;
    const id = action.id;
    const body = action.fields;
    const user = await findUser(caller, id);
    const self = user.id === caller.user.id;
    const manager = caller.user.profile === 'manager';
    if (!self && !manager) throw fail(UserUpdate.Errors.NotYourself, 'server.forbidden');
    const name = str(body, 'name', { label: 'name', required: false, min: 3, max: 60 }) ?? user.name;
    const profile = manager ? (oneOf(body, 'profile', PROFILES, { label: 'profile', required: false }) ?? user.profile) : user.profile;
    if (self && profile !== user.profile) throw fail(UserUpdate.Errors.OwnProfile, 'units.ownProfile');
    const unitIds = manager && body['unitIds'] !== undefined ? await readUnitIds(caller, body) : user.unitIds;
    const password = readPassword(body);
    if (password) await savePassword(repo, user.id, passwordHash(password));
    const saved = { ...user, name, profile, unitIds, initials: initialsOf(name) };
    await repo.users.update(userBeanOf(saved), userBeanOf(user), {
      name: PV.str,
      profile: 'manager',
      units: PV.singletonList({ unit: { id: PV.i64 } }),
      initials: PV.str,
    });
    return action.outcome({ user: saved });
  }
}
