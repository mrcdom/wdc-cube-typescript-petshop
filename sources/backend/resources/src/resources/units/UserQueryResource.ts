/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /users` on the server.
 */
import { UserQuery } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import type { ResourceDeps } from '../../rest/resource';
import { usersOf } from '../shared-data';
import type { ServerSession } from '../../rest/server-session';

export class UserQueryResource extends UserQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<UserQuery.Outcome> {
    return this.outcome({ users: await usersOf(this.deps.repo, new UserCriteria()) });
  }
}
