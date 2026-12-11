/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /users/:id` on the server.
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
    const caller = { repo: this.deps.repo, user: session.currentUser };
    return this.outcome({ user: await findUser(caller, pathId(this.pathParams['id'])) });
  }
}
