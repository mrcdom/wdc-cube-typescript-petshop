/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /sessao/recuperar` — pedir a recuperação da senha (simulada: a demonstração só confere que veio um
 * login). Pública. 204.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import { SessionErrors } from './session_types';

/** Recuperar a senha. */
export class SessionRecover extends RestAction<SessionRecover.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/sessao/recuperar' };
  static override readonly profiles: RestProfiles = 'public';

  /** O login de quem esqueceu a senha. */
  login(login: string): this {
    return this.bodyField('login', login);
  }

  /** O corpo inteiro (substitui o que houver). */
  fields(fields: SessionRecover.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): SessionRecover.Outcome {
    return this.decoded(reply, {});
  }

  override encode(outcome: SessionRecover.Outcome): RestResponse {
    return { status: outcome.status };
  }
}

export namespace SessionRecover {
  /** O corpo do pedido. */
  export interface Fields {
    login: string;
  }

  export type Outcome = RestOutcome;

  export const Errors = {
    /** Faltou o login. */
    LoginRequired: SessionErrors.LoginRequired,
  } as const;
}
