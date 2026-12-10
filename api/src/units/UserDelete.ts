/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `DELETE /usuarios/:id` — exclui um usuário sem atendimentos futuros (não a si mesmo). Só gerentes. 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors } from './unit_types';

/** Exclui um usuário. */
export class UserDelete extends RestAction<UserDelete.Outcome> {
  static override readonly route: RestRoute = { method: 'DELETE', path: '/usuarios/:id' };
  static override readonly profiles: RestProfiles = ['gerente'] satisfies Profile[];

  /** O usuário. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): UserDelete.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: UserDelete.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace UserDelete {
  export type Outcome = RestOutcome;

  export const Errors = {
    NotFound: UnitErrors.UserNotFound,
    /** Excluir a si mesmo, ou usuário com atendimentos futuros. */
    InUse: UnitErrors.Conflict,
  } as const;
}
