/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /users/:id` on the server: the manager changes anyone (name, profile, units, password); the others, only
 * themselves (name and password). The rule of who changes whom depends on the data (the target), so it lives here,
 * not in the action's profiles.
 */
import { PROFILES, UserUpdate } from 'petshop-shared-api';
import { initialsOf } from 'petshop-backend-domain/seed/users';
import { oneOf, str } from '../../validate';
import { fail, objectBody, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { passwordHash } from '../session/credentials';
import { findUser, readPassword, readUnitIds } from './unit_mapping';

export class UserUpdateResource extends UserUpdate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UserUpdate.Outcome> {
    const caller = { repo: this.deps.repo, user: session.currentUser };
    const { repo } = caller;
    const id = pathId(this.pathParams['id']);
    const body = objectBody(this.body);
    const user = await findUser(caller, id);
    const self = user.id === caller.user.id;
    const manager = caller.user.profile === 'manager';
    if (!self && !manager) throw fail(UserUpdate.Errors.NotYourself, 'server.forbidden');
    const name = str(body, 'name', { label: 'name', required: false, min: 3, max: 60 }) ?? user.name;
    const profile = manager ? (oneOf(body, 'profile', PROFILES, { label: 'profile', required: false }) ?? user.profile) : user.profile;
    if (self && profile !== user.profile) throw fail(UserUpdate.Errors.OwnProfile, 'units.ownProfile');
    const unitIds = manager && body['unitIds'] !== undefined ? await readUnitIds(caller, body) : user.unitIds;
    const password = readPassword(body);
    if (password) await repo.passwords.save({ id: user.id, hash: passwordHash(password) });
    const saved = await repo.users.save({ ...user, name, profile, unitIds, initials: initialsOf(name) });
    return this.outcome({ user: saved });
  }
}
