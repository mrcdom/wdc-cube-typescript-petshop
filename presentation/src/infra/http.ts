/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A conexão do aplicativo com a API: a base do endereço, o token da sessão e a política de 401.
 *
 * Os assuntos já convertidos para ações (`petshop-api`) chamam `new XxxVerbo()....run(apiSession())`: a sessão das
 * ações (token e idioma) sai daqui, e o envio é do `HttpClient` de `petshop-api` (a base é a mesma). Os assuntos
 * ainda não convertidos usam `request`/`upload`/`text` deste cliente, que somem quando o último for convertido.
 */
import { HttpClient as RestClient, type Session as RestSession } from 'petshop-api';
import type { ApiErrorBody } from 'petshop-contract';
import { ApiError } from '../domain/errors';
import { I18n } from '../i18n/i18n';
import { readStored, writeStored } from './storage';

const TOKEN_KEY = 'petshop:token';

/** Métodos HTTP usados. */
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

/** O cliente HTTP do aplicativo (um só). */
export class HttpClient {
  /** A instância usada pelos `*.api.ts`. */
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

  /** Faz a chamada e devolve o corpo JSON (ou `undefined` em 204). Falhas viram {@link ApiError}. */
  async request<T>(method: HttpMethod, path: string, body?: unknown): Promise<T> {
    const response = await this.#send(method, path, body === undefined ? undefined : JSON.stringify(body), 'application/json');
    if (response.status === 204) return undefined as T;
    return (await response.json().catch(() => undefined)) as T;
  }

  /**
   * Envia arquivos e campos como `multipart/form-data` (fotos, anexos, CSV) e devolve o corpo JSON.
   * O navegador põe o `Content-Type` com a fronteira; não defina à mão.
   */
  async upload<T>(path: string, form: FormData, method: Extract<HttpMethod, 'POST' | 'PUT'> = 'POST'): Promise<T> {
    const response = await this.#send(method, path, form, undefined);
    if (response.status === 204) return undefined as T;
    return (await response.json().catch(() => undefined)) as T;
  }

  /** Faz um GET e devolve o corpo como texto (ex.: o recibo em HTML). */
  async text(path: string): Promise<string> {
    const response = await this.#send('GET', path, undefined, undefined, 'text/html, text/plain, */*');
    return response.text();
  }

  /** A chamada em si: cabeçalhos, token, rede e política de erro; devolve a resposta já conferida (2xx). */
  async #send(
    method: HttpMethod,
    path: string,
    body: BodyInit | undefined,
    contentType: string | undefined,
    accept = 'application/json',
  ): Promise<Response> {
    // a API responde as mensagens no idioma da interface (negociação padrão por `Accept-Language`)
    const headers: Record<string, string> = { Accept: accept, 'Accept-Language': I18n.INSTANCE.locale };
    const token = this.token;
    if (token) headers['Authorization'] = `Bearer ${token}`;
    if (body !== undefined && contentType) headers['Content-Type'] = contentType;
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, { method, headers, ...(body !== undefined && { body }) });
    } catch (caught) {
      throw new ApiError(0, { code: 'rede', message: `Sem resposta do servidor (${String(caught)}).` });
    }
    if (!response.ok) {
      const payload = (await response.json().catch(() => undefined)) as unknown;
      const error = isErrorBody(payload) ? payload : { code: 'http', message: `Falha ${response.status}.` };
      if (response.status === 401 && token) this.onUnauthorized?.();
      throw new ApiError(response.status, error);
    }
    return response;
  }
}

function isErrorBody(value: unknown): value is ApiErrorBody {
  return typeof value === 'object' && value !== null && 'code' in value && 'message' in value;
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
