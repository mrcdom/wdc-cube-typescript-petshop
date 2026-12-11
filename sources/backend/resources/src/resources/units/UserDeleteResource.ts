/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /usuarios/:id` no servidor: exclui um usuário sem atendimentos futuros, nunca a si mesmo; a senha
 * trocada vai junto.
 */
import { UserDelete } from 'petshop-shared-api';
import { PasswordCriteria, UserCriteria, VisitCriteria } from 'petshop-backend-domain';
import { absMinutes } from 'petshop-backend-domain/util/dates';
import { fail, pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findUser } from './unit_mapping';

export class UserDeleteResource extends UserDelete {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UserDelete.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    const { data } = caller;
    const user = await findUser(caller, pathId(this.pathParams['id']));
    if (user.id === caller.user.id) throw fail(UserDelete.Errors.DeleteSelf, 'units.deleteSelf');
    const now = absMinutes(data.context.now());
    const visits = await data.visits.list(new VisitCriteria().professionalId().eq(user.id).status().ne('cancelled'));
    if (visits.some((v) => absMinutes(v.start) > now)) throw fail(UserDelete.Errors.HasVisits, 'units.userHasVisits');
    await data.users.delete(new UserCriteria().userId().eq(user.id));
    await data.passwords.delete(new PasswordCriteria().userId().eq(user.id));
    return this.outcome({}, 204);
  }
}
