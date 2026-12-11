/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `DELETE /session` no servidor: o token é sem estado, então não há o que apagar; só confirma (204).
 */
import { SessionDelete } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';

export class SessionDeleteResource extends SessionDelete {
  // todo Resource recebe as dependências, mesmo quando não as usa: o roteador e o Nest os criam todos iguais
  constructor(_deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SessionDelete.Outcome> {
    return this.outcome({}, 204);
  }
}
