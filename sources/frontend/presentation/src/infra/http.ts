/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The application's connection to the API: the address base, the session token and the 401 policy.
 *
 * The presenters call `new XxxVerb()....run(apiSession())`: the actions' session (token and language) comes from here, and
 * sending belongs to the `HttpClient` of `petshop-shared-api` (the base is the same). Images: the address action (`PetImageGet().url`)
 * for the public generated drawings; `apiUrl` for the paths the API itself returns (`photoUrl`, and every uploaded file: the
 * server signs those addresses, the client never builds one).
 */
import { HttpClient as RestClient, type Session as RestSession } from 'petshop-shared-api';
import { I18n } from '../i18n/i18n';
import { readStored, writeStored } from './storage';

const TOKEN_KEY = 'petshop:token';
const ADDRESS_KEY = 'petshop:address-key';

/** The application's HTTP client (a single one). */
export class HttpClient {
  /** The application's instance. */
  static readonly INSTANCE = new HttpClient();

  #onUnauthorized: (() => void) | undefined;

  /** Base of the calls (`${BASE_URL}api`); the renderer sets it at startup. It is the same as the actions'. */
  get baseUrl(): string {
    return RestClient.INSTANCE.baseUrl;
  }

  set baseUrl(value: string) {
    RestClient.INSTANCE.baseUrl = value;
  }

  /** Called when the API answers 401 with an open session (expired session), here or in an action. */
  get onUnauthorized(): (() => void) | undefined {
    return this.#onUnauthorized;
  }

  set onUnauthorized(listener: (() => void) | undefined) {
    this.#onUnauthorized = listener;
    RestClient.INSTANCE.onFailure = (error, session) => {
      if (error.status === 401 && session.token) this.#onUnauthorized?.();
    };
  }

  /** The actions' session: the stored token and the interface language. */
  session(): RestSession {
    return { token: this.token, locale: I18n.INSTANCE.locale };
  }

  /** Session token, stored in `sessionStorage` (survives F5, not another tab). */
  get token(): string | undefined {
    return readStored('session', TOKEN_KEY);
  }

  set token(value: string | undefined) {
    writeStored('session', TOKEN_KEY, value);
  }

  /**
   * The key that seals the screen addresses of the session (`UserSession.addressKey`), stored next to the token in
   * `sessionStorage` (never `localStorage`): read before the start, so an F5 reopens the sealed address.
   */
  get addressKey(): string | undefined {
    return readStored('session', ADDRESS_KEY);
  }

  set addressKey(value: string | undefined) {
    writeStored('session', ADDRESS_KEY, value);
  }
}

/** The session the presenters run the actions with (`await new UserGet().id(7).run(apiSession())`). */
export function apiSession(): RestSession {
  return HttpClient.INSTANCE.session();
}

/**
 * Absolute address of a path the API returns relative (`img/pet/12.svg`, `files/7`), for `<img src>` and
 * links: the API base + the path.
 */
export function apiUrl(relative: string): string {
  return `${HttpClient.INSTANCE.baseUrl}/${relative}`;
}
