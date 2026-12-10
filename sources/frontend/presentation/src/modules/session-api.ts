/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Acesso da raiz à sessão na API: ler a do token guardado e fechá-la. O token local é da
 * infraestrutura (`HttpClient`); quem guarda a sessão aberta é o {@link RootPresenter}.
 */
import { RestErrors, SessionDelete, SessionGet } from 'petshop-shared-api';
import type { Session } from '../domain/index';
import { apiSession, HttpClient } from '../infra/index';

/** A sessão do token guardado, ou `undefined` (sem token, ou vencido: então o token é esquecido). */
export async function fetchSession(): Promise<Session | undefined> {
  const session = apiSession();
  if (!session.token) return undefined;
  try {
    return (await new SessionGet().run(session)).session;
  } catch (caught) {
    if (!RestErrors.Session.is(caught)) throw caught;
    HttpClient.INSTANCE.token = undefined;
    return undefined;
  }
}

/** Fecha a sessão no servidor, se há token (a falha chega a quem chamou). */
export async function closeSession(): Promise<void> {
  const session = apiSession();
  if (session.token) await new SessionDelete().run(session);
}
