/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /session` — sair. Pública (o token é sem estado: sair é esquecê-lo; o servidor só confirma). 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';

/** Sair. */
export class SessionDelete extends RestAction<SessionDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/session' };
  static override readonly profiles: RestProfiles = 'public';

  protected override decode(reply: RestReply): SessionDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: SessionDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace SessionDelete {
  export type Outcome = RestOutcome;
}
