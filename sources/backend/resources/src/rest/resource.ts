/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A infraestrutura dos Resources (`XxxVerboResource extends XxxVerbo`), comum ao worker e ao Nest:
 *
 * - `ResourceDeps` — as dependências que todo Resource recebe no construtor (os dados no contexto do pedido e o
 *   servidor: relógio, tarefas lentas);
 * - `ResourceClass` — a classe de um Resource: a rota e os perfis vêm herdados da ação;
 * - ajudantes de entrada (`objectBody`, `lenientBody`, `pathId`) com as respostas de sempre (400, 404);
 * - `fail(def, chave)` — lança um erro estruturado da ação com a mensagem traduzida no idioma do pedido;
 * - `responseOf` — a `RestResponse` de `encode` como `Response` (JSON, sem corpo ou arquivo `RestBinary`);
 * - `actionRoute` — o Resource como rota do roteador neutro (o worker), no lugar das rotas `{ run(ctx) }`.
 */
import { FileErrors, isRestBinary, type RestAction, type RestErrorDef, type RestOutcome, type RestResponse } from 'petshop-shared-api';
import type { Profile } from 'petshop-shared-api';
import type { PetshopData } from 'petshop-backend-domain';
import { badRequest, HttpError, json } from '../http';
import { msg, type MessageKey, type MessageValue } from '../i18n/i18n';
import type { Ctx, Route } from '../route';
import type { Server } from '../server';
import { ServerSession } from './server-session';

/** As dependências de todo Resource. */
export interface ResourceDeps {
  /** Os dados no contexto do pedido (idioma, relógio, usuário): repositórios, transações e arquivos. */
  data: PetshopData;
  /** O servidor neutro: relógio e tarefas lentas. */
  server: Server;
}

/** Um Resource: a ação com `run` sobre os dados. */
export type Resource<O extends RestOutcome = RestOutcome> = RestAction<O> & { run(session: ServerSession): Promise<O> };

/** A classe de um Resource (rota, perfis e aceite herdados da ação). */
export interface ResourceClass<R extends Resource = Resource> {
  new (deps: ResourceDeps): R;
  readonly name: string;
  readonly route: RestAction['definition']['route'];
  readonly profiles: RestAction['definition']['profiles'];
  readonly simulated: boolean;
  /** O corpo que não é `multipart` chega como o texto que veio, sem olhar o `Content-Type` (a planilha CSV). */
  readonly textBody?: boolean;
}

// :: Erros

/** Um erro estruturado da ação, com a mensagem (chave do catálogo) traduzida no idioma do pedido e a `reason` dela. */
export function fail(definition: RestErrorDef, key: MessageKey, values?: Record<string, MessageValue>): HttpError {
  return new HttpError(definition.status, definition.code, msg(key, values), definition.reason);
}

// :: Entrada

/** Marca de corpo que não é JSON válido (o worker e o middleware do Nest a põem no lugar do corpo). */
export const BAD_JSON: unique symbol = Symbol('BAD_JSON');

/** Marca de corpo `multipart/form-data` que não se conseguiu ler. */
export const BAD_FORM: unique symbol = Symbol('BAD_FORM');

/**
 * O corpo como `FormData` (envio de arquivos); senão, 400 `request`/`files.multipart`. O worker e o Nest entregam o
 * `multipart/form-data` já lido como `FormData` (o mesmo objeto da Fetch API nos dois).
 */
export function formBody(body: unknown): FormData {
  if (!(body instanceof FormData)) throw fail(FileErrors.NotMultipart, 'files.multipart');
  return body;
}

/** O corpo como objeto JSON; senão, 400 (`request.badJson` se malformado ou vazio, `request.notObject` se outro valor). */
export function objectBody(body: unknown): Record<string, unknown> {
  if (body === undefined || body === BAD_JSON) throw badRequest('request.badJson');
  if (typeof body !== 'object' || body === null || Array.isArray(body)) throw badRequest('request.notObject');
  return body as Record<string, unknown>;
}

/** O corpo como objeto, tolerante: o que não for objeto conta como vazio (os campos faltando decidem). */
export function lenientBody(body: unknown): Record<string, unknown> {
  return typeof body === 'object' && body !== null && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}

/** Id numérico do caminho; senão, 404 (o recurso não existe). */
export function pathId(value: string | number | undefined): number {
  const raw = String(value ?? '');
  if (!/^\d{1,9}$/.test(raw)) throw new HttpError(404, 'nao_encontrado', msg('server.notFound'));
  return Number(raw);
}

// :: Saída

/** A resposta HTTP de um Outcome (`encode` da ação). */
export function responseOf(reply: RestResponse): Response {
  const { status, headers = {}, body } = reply;
  if (body === undefined) return new Response(null, { status, headers });
  if (isRestBinary(body)) {
    const text = typeof body.bytes === 'string';
    return new Response(body.bytes as BodyInit, {
      status,
      headers: {
        'Content-Type': text && !body.contentType.includes('charset') ? `${body.contentType}; charset=utf-8` : body.contentType,
        ...(body.fileName !== undefined && { 'Content-Disposition': `attachment; filename="${body.fileName}"` }),
        ...(body.cache && { 'Cache-Control': 'public, max-age=86400' }),
        ...headers,
      },
    });
  }
  const response = json(body, status);
  for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
  return response;
}

// :: O worker: o Resource como rota do roteador neutro

/** O corpo do pedido como o Resource o recebe: JSON como veio (ou `BAD_JSON`), `FormData` (ou `BAD_FORM`), ou nada. */
async function bodyOfRequest(request: Request, textBody = false): Promise<unknown> {
  if (request.method === 'GET' || request.method === 'HEAD') return undefined;
  if ((request.headers.get('Content-Type') ?? '').startsWith('multipart/form-data')) return request.formData().catch(() => BAD_FORM);
  const text = await request.text();
  if (textBody) return text;
  if (!text) return undefined;
  // texto puro (a planilha CSV da importação): vai como veio
  if ((request.headers.get('Content-Type') ?? '').startsWith('text/')) return text;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return BAD_JSON;
  }
}

/** Preenche os sacos de parâmetros da ação com o que veio no pedido (texto; o Resource valida). */
export function fillFromRequest(resource: Resource, params: Record<string, string>, query: URLSearchParams, body: unknown): void {
  Object.assign(resource.pathParams, params);
  for (const key of new Set(query.keys())) {
    const values = query.getAll(key);
    resource.queryParams[key] = values.length > 1 ? values : values[0];
  }
  resource.body = body;
}

/**
 * O Resource como rota do roteador neutro: a rota e os perfis vêm da ação (`'public'` = sem sessão); a cada pedido,
 * um Resource novo com as dependências, os parâmetros preenchidos e a `ServerSession` montada dos cabeçalhos e do
 * usuário que o roteador validou.
 */
export function actionRoute(Resource: ResourceClass): Route {
  const { route, profiles } = Resource;
  return {
    method: route.method,
    path: route.path,
    auth: profiles !== 'public',
    simulate: Resource.simulated,
    ...(Array.isArray(profiles) && { profiles: profiles as readonly Profile[] }),
    async run(ctx: Ctx) {
      const resource = new Resource({ data: ctx.data, server: ctx.server });
      fillFromRequest(resource, ctx.params, ctx.query, await bodyOfRequest(ctx.request, Resource.textBody));
      const session = serverSessionOf(ctx);
      return responseOf(resource.encode(await resource.run(session)));
    },
  };
}

/** A `ServerSession` de um pedido do roteador neutro. */
export function serverSessionOf(ctx: Ctx): ServerSession {
  const headers = ctx.request.headers;
  return new ServerSession(
    { authorization: headers.get('Authorization'), acceptLanguage: headers.get('Accept-Language') },
    ctx.user ?? null,
    ctx.server,
  );
}
