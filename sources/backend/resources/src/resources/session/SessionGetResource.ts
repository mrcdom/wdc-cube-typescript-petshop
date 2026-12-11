/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /session` no servidor: a sessão do token (o usuário já foi validado pelo roteador ou pela guarda).
 */
import { SessionGet } from 'petshop-shared-api';
import type { ResourceDeps } from '../../rest/resource';
import type { ServerSession } from '../../rest/server-session';
import { sessionOf } from './session_mapping';

export class SessionGetResource extends SessionGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(session: ServerSession): Promise<SessionGet.Outcome> {
    return this.outcome({ session: await sessionOf(this.deps.data, session.currentUser, session.token ?? '') });
  }
}
