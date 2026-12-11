/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The actions' HTTP client: a single one (`HttpClient.INSTANCE`), replaceable. It measures the time, hands the request to the
 * platform's transport (by default, `fetch`: browser, service worker, Node 18+) and notifies whoever wants of the
 * failures (the presentation uses the notice to handle the expired session). No business logic here.
 *
 * To swap the platform (tests, another transport): `HttpClient.INSTANCE = new HttpClient(myTransport)`.
 */
import { type RestReply, type RestRequest, type Session } from '../rest_types';
import { RestError } from '../rest_error';
import { fetchTransport } from './fetch-client';

/** Transport: sends the request and returns the success response, or throws `RestError`. */
export type HttpTransport = (request: RestRequest, session: Session, baseUrl: string) => Promise<Omit<RestReply, 'elapsedMs'>>;

const clock = (): number => (globalThis as { performance?: { now(): number } }).performance?.now() ?? Date.now();

/** The actions' HTTP client. */
export class HttpClient {
  /** The instance the actions use. */
  static INSTANCE = new HttpClient(fetchTransport);

  /** API base when the session does not say otherwise. */
  baseUrl = '/api';

  /** Called on every failure (`RestError`), before it reaches the caller. */
  onFailure: ((error: RestError, session: Session) => void) | undefined;

  constructor(readonly transport: HttpTransport) {}

  /** Sends an action's request; returns the response with the time spent. Failures are `RestError`. */
  async send(request: RestRequest, session: Session): Promise<RestReply> {
    const started = clock();
    try {
      const reply = await this.transport(request, session, session.baseUrl ?? this.baseUrl);
      return { ...reply, elapsedMs: Math.round(clock() - started) };
    } catch (caught) {
      if (caught instanceof RestError) this.onFailure?.(caught, session);
      throw caught;
    }
  }
}
