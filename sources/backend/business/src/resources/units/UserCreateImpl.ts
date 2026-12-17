/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /users` on the server: adds a user (unique login; optional password, otherwise the demo one). The
 * avatar's initials and color come from the name and the id.
 */
import { PROFILES, UserCreate } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { hueOf, initialsOf } from 'petshop-backend-domain';
import { oneOf, received, str } from '../../validate';
import { fail } from '../../rest/resource';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { passwordHash } from '../session/credentials';
import { userBeanOf, userOf } from '../shared-data';
import { savePassword } from './password_write';
import { readPassword, readUnitIds } from './unit_mapping';

const PV = ProjectionValues.INSTANCE;

export class UserCreateImpl extends ApiImpl<UserCreate> {
  constructor() {
    super(UserCreate);
  }

  async execute(action: UserCreate, session: ServerSession): Promise<UserCreate.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    const { repo } = caller;
    const body = received(action.fields);
    const name = str(body, 'name', { label: 'name', min: 3, max: 60 });
    const login = str(body, 'login', { label: 'login', min: 3, max: 20, pattern: /^[a-z0-9._-]+$/ }).toLowerCase();
    // prettier-ignore
    const same = await repo.users.count(new UserCriteria()
      .login().eq(login));
    if (same > 0) throw fail(UserCreate.Errors.LoginTaken, 'units.loginTaken', { login });

    const profile = oneOf(body, 'profile', PROFILES, { label: 'profile' });
    const unitIds = await readUnitIds(caller, body);
    const password = readPassword(body);
    // the hue comes from the id, which the insert gives
    const bean = userBeanOf({ name, login, profile, unitIds, initials: initialsOf(name), hue: 0 });
    await repo.users.insert(bean);
    const id = bean.id!;
    await repo.users.update({ id, hue: hueOf(id) }, { id, hue: 0 }, { hue: PV.i32 });
    if (password) await savePassword(repo, id, passwordHash(password));
    return action.outcome({ user: userOf({ ...bean, hue: hueOf(id) }) }, 201);
  }
}
