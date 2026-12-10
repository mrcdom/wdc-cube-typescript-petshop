/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Recurso da sessão: entrar, saber quem está (na volta ao aplicativo) e sair.
 */
import { ApiError } from '../domain/errors';
import type { Session, SignInRequest } from '../domain/session';
import { HttpClient } from './http';

/** Acesso ao recurso `/sessao`. */
export class SessionApi {
  /** A instância usada pelos presenters (os testes a espionam). */
  static readonly INSTANCE = new SessionApi();

  readonly #http = HttpClient.INSTANCE;

  /** Abre a sessão e guarda o token. Credenciais erradas: {@link ApiError} com estado 401. */
  async signIn(request: SignInRequest): Promise<Session> {
    const session = await this.#http.request<Session>('POST', '/sessao', request);
    this.#http.token = session.token;
    return session;
  }

  /** A sessão do token guardado, ou `undefined` (sem token, ou vencido). */
  async current(): Promise<Session | undefined> {
    if (!this.#http.token) return undefined;
    try {
      return await this.#http.request<Session>('GET', '/sessao');
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        this.#http.token = undefined;
        return undefined;
      }
      throw caught;
    }
  }

  /** Fecha a sessão (no servidor e aqui). */
  async signOut(): Promise<void> {
    try {
      if (this.#http.token) await this.#http.request<void>('DELETE', '/sessao');
    } finally {
      this.#http.token = undefined;
    }
  }

  /** Pede a recuperação de senha (simulada: a API sempre aceita). */
  async recover(login: string): Promise<void> {
    await this.#http.request<void>('POST', '/sessao/recuperar', { login });
  }
}
