/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /usuarios` no servidor: inclui um usuário (login único; senha opcional, senão a da demonstração). As
 * iniciais e a cor do avatar saem do nome e do id.
 */
import { PROFILES, UserCreate } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import { hueOf, initialsOf } from 'petshop-backend-domain/seed/users';
import { oneOf, str } from '../../validate';
import { fail, objectBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { passwordHash } from '../session/credentials';
import { readPassword, readUnitIds } from './unit_mapping';

export class UserCreateResource extends UserCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UserCreate.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data } = caller;
    const body = objectBody(this.body);
    const name = str(body, 'name', { label: 'Nome', min: 3, max: 60 });
    const login = str(body, 'login', { label: 'Login', min: 3, max: 20, pattern: /^[a-z0-9._-]+$/ }).toLowerCase();
    if ((await data.users.count(new UserCriteria().login().eq(login))) > 0) throw fail(UserCreate.Errors.LoginTaken, 'units.loginTaken', { login });
    const profile = oneOf(body, 'profile', PROFILES, { label: 'Perfil' });
    const unitIds = await readUnitIds(caller, body);
    const password = readPassword(body);
    const draft = await data.users.create({ name, login, profile, unitIds, initials: initialsOf(name), hue: 0 });
    const user = await data.users.save({ ...draft, hue: hueOf(draft.id) });
    if (password) await data.passwords.save({ id: user.id, hash: passwordHash(password) });
    return this.outcome({ user }, 201);
  }
}
