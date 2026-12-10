/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /usuarios/:id` — altera um usuário. O gerente altera qualquer um (nome, perfil, unidades, senha); os demais,
 * só a si mesmos (nome e senha). Ninguém muda o próprio perfil. Devolve o usuário gravado.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { UnitErrors, type User, type UserDraft } from './unit_types';

/** Altera um usuário. */
export class UserUpdate extends RestAction<UserUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/usuarios/:id' };

  /** O usuário. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Os campos a gravar (os ausentes ficam como estão; `login` é ignorado); substitui o corpo. */
  fields(fields: UserUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): UserUpdate.Outcome {
    return this.decoded(reply, { user: reply.body as User });
  }

  override encode(outcome: UserUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.user };
  }
}

export namespace UserUpdate {
  /** O corpo do pedido. */
  export type Fields = Partial<UserDraft>;

  export interface Outcome extends RestOutcome {
    user: User;
  }

  export const Errors = {
    NotFound: UnitErrors.UserNotFound,
    /** Quem não é gerente quis alterar outro usuário. */
    NotYourself: UnitErrors.NotYourself,
    /** Mudar o próprio perfil. */
    OwnProfile: UnitErrors.OwnProfile,
    Invalid: UnitErrors.Invalid,
  } as const;
}
