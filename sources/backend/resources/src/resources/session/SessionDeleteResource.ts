/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /session` on the server: the token is stateless, so there is nothing to delete; it just confirms (204).
 */
import { SessionDelete } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class SessionDeleteResource extends SessionDelete {
  // every Resource receives the dependencies, even when it does not use them: the router and Nest create them all alike
  constructor(_deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SessionDelete.Outcome> {
    return this.outcome({}, 204);
  }
}
