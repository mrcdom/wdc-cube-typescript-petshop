/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /users` on the server.
 */
import { UserQuery } from 'petshop-shared-api';
import { UserCriteria } from 'petshop-backend-domain';
import { usersOf } from '../shared-data';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class UserQueryImpl extends ApiImpl<UserQuery> {
  constructor() {
    super(UserQuery);
  }

  async execute(action: UserQuery, session: ServerSession): Promise<UserQuery.Outcome> {
    return action.outcome({ users: await usersOf(session.repo, new UserCriteria()) });
  }
}
