/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /usuarios` — inclui um usuário (login único; sem senha, vale a da demonstração). Só gerentes. 201 com o
 * usuário criado.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors, type User, type UserDraft } from './unit_types';

/** Inclui um usuário. */
export class UserCreate extends RestAction<UserCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/usuarios' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** Os campos do usuário (`login` obrigatório aqui); substitui o corpo. */
  fields(fields: UserCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): UserCreate.Outcome {
    return this.decoded(reply, { user: reply.body as User });
  }

  override encode(outcome: UserCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.user };
  }
}

export namespace UserCreate {
  /** O corpo do pedido. */
  export type Fields = UserDraft & { login: string };

  export interface Outcome extends RestOutcome {
    /** O usuário criado (com id, iniciais e cor). */
    user: User;
  }

  export const Errors = {
    Invalid: UnitErrors.Invalid,
    /** O login já é de outro usuário. */
    LoginTaken: UnitErrors.LoginTaken,
  } as const;
}
