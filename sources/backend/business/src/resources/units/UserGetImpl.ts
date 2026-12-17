/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /users/:id` on the server.
 */
import { UserGet } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';
import { findUser } from './unit_mapping';

export class UserGetImpl extends ApiImpl<UserGet> {
  constructor() {
    super(UserGet);
  }

  async execute(action: UserGet, session: ServerSession): Promise<UserGet.Outcome> {
    const caller = { repo: session.repo, user: session.currentUser };
    return action.outcome({ user: await findUser(caller, action.id) });
  }
}
