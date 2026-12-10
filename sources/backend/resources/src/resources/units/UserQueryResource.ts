/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /usuarios` no servidor.
 */
import { UserQuery } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class UserQueryResource extends UserQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<UserQuery.Outcome> {
    return this.outcome({ users: await this.deps.data.users.list(new UserCriteria()) });
  }
}
