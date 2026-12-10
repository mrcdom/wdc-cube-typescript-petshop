/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Respostas e erros no formato do contrato (`{ code, message }`).
 */
import type { ApiErrorBody } from 'petshop-presentation/domain';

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
export function failure(status: number, code: string, message: string): Response {
  const body: ApiErrorBody = { code, message };
  return json(body, status);
}

/** Resposta de texto (HTML, SVG, CSV). As imagens geradas podem ficar em cache. */
export function text(body: string, type: string, cache = false): Response {
  return new Response(body, {
    headers: { 'Content-Type': `${type}; charset=utf-8`, ...(cache && { 'Cache-Control': 'public, max-age=86400' }) },
  });
}

/** Erro que vira resposta `{ code, message }` com o estado. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** 404 do recurso. */
export const notFound = (what = 'Recurso'): HttpError => new HttpError(404, 'nao_encontrado', `${what} não encontrado.`);

/** 422 de validação. */
export const invalid = (message: string): HttpError => new HttpError(422, 'validacao', message);

/** 400 de pedido malformado. */
export const badRequest = (message: string): HttpError => new HttpError(400, 'pedido', message);

/** 409 de conflito. */
export const conflict = (message: string): HttpError => new HttpError(409, 'conflito', message);

/** 403 de perfil sem acesso. */
export const forbidden = (message = 'Seu perfil não tem acesso a esta operação.'): HttpError => new HttpError(403, 'acesso', message);

/** Lê o corpo JSON do pedido, ou `undefined` se não for JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}
