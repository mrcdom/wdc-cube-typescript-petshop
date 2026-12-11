/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /session` no servidor: confere login e senha e abre a sessão com um token novo.
 *
 * O corpo é lido com tolerância (JSON malformado ou não-objeto conta como vazio → 422), como sempre foi.
 */
import { SessionCreate } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import { fail, lenientBody, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { checkPassword, newToken } from './credentials';
import { sessionOf } from './session_mapping';

export class SessionCreateResource extends SessionCreate {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SessionCreate.Outcome> {
    const { data } = this.deps;
    // validação própria da ação: os dois campos, como texto
    const input = lenientBody(this.body);
    if (typeof input['login'] !== 'string' || typeof input['password'] !== 'string') {
      throw fail(SessionCreate.Errors.CredentialsRequired, 'session.credentialsRequired');
    }
    // o que depende dos dados: o usuário existe e a senha confere
    const login = input['login'].trim().toLowerCase();
    const [user] = await data.users.fetch(new UserCriteria().login().eq(login), 0, 1);
    if (!user || !(await checkPassword(data, user, input['password']))) {
      throw fail(SessionCreate.Errors.CredentialsInvalid, 'session.credentialsInvalid');
    }
    return this.outcome({ session: await sessionOf(data, user, newToken(user)) });
  }
}
