/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O cliente HTTP das ações: um só (`HttpClient.INSTANCE`), substituível. Ele mede o tempo, entrega o pedido ao
 * transporte da plataforma (por padrão, `fetch`: navegador, service worker, Node 18+) e avisa quem quiser das
 * falhas (a apresentação usa o aviso para tratar a sessão vencida). Nada de negócio aqui.
 *
 * Para trocar a plataforma (testes, outro transporte): `HttpClient.INSTANCE = new HttpClient(meuTransporte)`.
 */
import { type RestReply, type RestRequest, type Session } from '../rest_types';
import { RestError } from '../rest_error';
import { fetchTransport } from './fetch-client';

/** Transporte: envia o pedido e devolve a resposta de sucesso, ou lança `RestError`. */
export type HttpTransport = (request: RestRequest, session: Session, baseUrl: string) => Promise<Omit<RestReply, 'elapsedMs'>>;

const clock = (): number => (globalThis as { performance?: { now(): number } }).performance?.now() ?? Date.now();

/** O cliente HTTP das ações. */
export class HttpClient {
  /** A instância que as ações usam. */
  static INSTANCE = new HttpClient(fetchTransport);

  /** Base da API quando a sessão não diz outra. */
  baseUrl = '/api';

  /** Chamado a cada falha (`RestError`), antes de ela chegar a quem chamou. */
  onFailure: ((error: RestError, session: Session) => void) | undefined;

  constructor(readonly transport: HttpTransport) {}

  /** Envia o pedido de uma ação; devolve a resposta com o tempo gasto. Falhas são `RestError`. */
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
