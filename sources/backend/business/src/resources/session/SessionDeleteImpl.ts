/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /session` on the server: the token is stateless, so there is nothing to delete; it just confirms (204).
 */
import { SessionDelete } from 'petshop-shared-api';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class SessionDeleteImpl extends ApiImpl<SessionDelete> {
  constructor() {
    super(SessionDelete);
  }

  async execute(action: SessionDelete, _session: ServerSession): Promise<SessionDelete.Outcome> {
    return action.outcome({}, 204);
  }
}
