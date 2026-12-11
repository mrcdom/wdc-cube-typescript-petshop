/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /session` — entrar com login e senha. Pública. Devolve a sessão com um token novo.
 *
 *   const { session } = await new SessionCreate().login('ana').password('petshop').run({ locale: 'pt-BR' });
 */
import { RestAction } from '../rest_action';
import { type RestOutcome, type RestProfiles, type RestReply, type RestResponse, type RestRoute } from '../rest_types';
import { restError } from '../rest_error';
import { SessionErrors, type SignInRequest, type UserSession } from './session_types';

/** Entrar. */
export class SessionCreate extends RestAction<SessionCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/session' };
  static override readonly profiles: RestProfiles = 'public';

  /** Os dois campos de uma vez (substitui o corpo). */
  fields(fields: SessionCreate.Fields): this {
    this.body = fields;
    return this;
  }

  /** Login (o servidor ignora caixa e espaços nas pontas). */
  login(login: string): this {
    return this.bodyField('login', login);
  }

  /** Senha. */
  password(password: string): this {
    return this.bodyField('password', password);
  }

  protected override decode(reply: RestReply): SessionCreate.Outcome {
    return this.decoded(reply, { session: reply.body as UserSession });
  }

  override encode(outcome: SessionCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.session };
  }
}

export namespace SessionCreate {
  /** O corpo do pedido. */
  export type Fields = SignInRequest;

  export interface Outcome extends RestOutcome {
    /** A sessão aberta (com o token a guardar). */
    session: UserSession;
  }

  export const Errors = {
    /** Faltou o login ou a senha. */
    CredentialsRequired: SessionErrors.CredentialsRequired,
    /** Login ou senha não conferem. */
    CredentialsInvalid: restError(401, 'credentials', 'session.credentials_invalid', 'login ou senha não conferem'),
  } as const;
}
