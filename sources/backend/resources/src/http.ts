/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Respostas e erros no formato do contrato (`{ code, message }`).
 */
import type { RestErrorBody } from 'petshop-shared-api';
import { msg, Translator, type MessageKey, type MessageValue, type Msg } from './i18n/i18n';
import type { Messages } from './i18n/messages/pt-BR';

/** Resposta JSON. */
export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

/** Resposta 201 com o registro criado. */
export function created(body: unknown): Response {
  return json(body, 201);
}

/** Resposta sem corpo. */
export function noContent(): Response {
  return new Response(null, { status: 204 });
}

/** Resposta de erro. */
export function failure(status: number, code: string, message: string, reason?: string): Response {
  const body: RestErrorBody = { code, message, ...(reason !== undefined && { reason }) };
  return json(body, status);
}

/** Resposta de texto (HTML, SVG, CSV). As imagens geradas podem ficar em cache. */
export function text(body: string, type: string, cache = false): Response {
  return new Response(body, {
    headers: { 'Content-Type': `${type}; charset=utf-8`, ...(cache && { 'Cache-Control': 'public, max-age=86400' }) },
  });
}

/**
 * Erro que vira resposta `{ code, message, reason? }` com o estado; a mensagem é traduzida no idioma do pedido. A
 * `reason` vem da definição do erro declarado (`fail(def, chave)`); os erros genéricos não têm.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly msg: Msg,
    readonly reason?: string,
  ) {
    // o texto do Error (registros, depuração) fica em pt-BR
    super(Translator.of('pt-BR').t(msg));
  }
}

/** Entidades com mensagem de "não encontrado". */
export type Entity = keyof Messages['notFound'];

/** 404 do recurso. */
export const notFound = (what: Entity = 'resource'): HttpError => new HttpError(404, 'not_found', msg(`notFound.${what}`));

/** 422 de validação. */
export const invalid = (key: MessageKey, values?: Record<string, MessageValue>): HttpError => new HttpError(422, 'validation', msg(key, values));

/** 400 de pedido malformado. */
export const badRequest = (key: MessageKey, values?: Record<string, MessageValue>): HttpError => new HttpError(400, 'bad_request', msg(key, values));

/** 409 de conflito. */
export const conflict = (key: MessageKey, values?: Record<string, MessageValue>): HttpError => new HttpError(409, 'conflict', msg(key, values));

/** 403 de perfil sem acesso. */
export const forbidden = (key: MessageKey = 'server.forbidden'): HttpError => new HttpError(403, 'forbidden', msg(key));

/** Lê o corpo JSON do pedido, ou `undefined` se não for JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
