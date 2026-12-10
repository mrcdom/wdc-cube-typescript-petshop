/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /usuarios/:id` no servidor.
 */
import { UserGet } from 'petshop-shared-api';
import { pathId, type ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { findUser } from './unit_mapping';

export class UserGetResource extends UserGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<UserGet.Outcome> {
    const caller = { data: this.deps.data, user: session.currentUser };
    return this.outcome({ user: await findUser(caller, pathId(this.pathParams['id'])) });
  }
}
