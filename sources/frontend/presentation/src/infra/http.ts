/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A conexão do aplicativo com a API: a base do endereço, o token da sessão e a política de 401.
 *
 * Os presenters chamam `new XxxVerbo()....run(apiSession())`: a sessão das ações (token e idioma) sai daqui, e o
 * envio é do `HttpClient` de `petshop-shared-api` (a base é a mesma). Imagens: a ação de endereço (`PetImageGet().url`)
 * quando o cliente monta o caminho; `apiUrl` só para os caminhos que a própria API devolve (`photoUrl`).
 */
import { HttpClient as RestClient, type Session as RestSession } from 'petshop-shared-api';
import { I18n } from '../i18n/i18n';
import { readStored, writeStored } from './storage';

const TOKEN_KEY = 'petshop:token';

/** O cliente HTTP do aplicativo (um só). */
export class HttpClient {
  /** A instância do aplicativo. */
  static readonly INSTANCE = new HttpClient();

  #onUnauthorized: (() => void) | undefined;

  /** Base das chamadas (`${BASE_URL}api`); o renderer a define na partida. É a mesma das ações. */
  get baseUrl(): string {
    return RestClient.INSTANCE.baseUrl;
  }

  set baseUrl(value: string) {
    RestClient.INSTANCE.baseUrl = value;
  }

  /** Chamado quando a API responde 401 com uma sessão aberta (sessão vencida), aqui ou numa ação. */
  get onUnauthorized(): (() => void) | undefined {
    return this.#onUnauthorized;
  }

  set onUnauthorized(listener: (() => void) | undefined) {
    this.#onUnauthorized = listener;
    RestClient.INSTANCE.onFailure = (error, session) => {
      if (error.status === 401 && session.token) this.#onUnauthorized?.();
    };
  }

  /** A sessão das ações: o token guardado e o idioma da interface. */
  session(): RestSession {
    return { token: this.token, locale: I18n.INSTANCE.locale };
  }

  /** Token da sessão, guardado em `sessionStorage` (sobrevive ao F5, não a outra aba). */
  get token(): string | undefined {
    return readStored('session', TOKEN_KEY);
  }

  set token(value: string | undefined) {
    writeStored('session', TOKEN_KEY, value);
  }
}

/** A sessão com que os presenters executam as ações (`await new UserGet().id(7).run(apiSession())`). */
export function apiSession(): RestSession {
  return HttpClient.INSTANCE.session();
}

/**
 * Endereço absoluto de um caminho que a API devolve relativo (`img/pet/12.svg`, `arquivos/7`), para `<img src>` e
 * links: a base da API + o caminho.
 */
export function apiUrl(relative: string): string {
  return `${HttpClient.INSTANCE.baseUrl}/${relative}`;
}
