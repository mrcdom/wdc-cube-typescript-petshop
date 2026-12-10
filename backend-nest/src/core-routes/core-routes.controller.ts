/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * O adaptador genérico: as áreas do núcleo que ainda não têm serviços tipados (tutores, agenda, catálogo, vendas,
 * campanhas, relatórios, arquivos, demonstração) são atendidas por este controlador, registrado depois dos
 * controladores tipados (estes têm precedência). Ele não é uma casca: o pedido passa pelo mesmo pipeline do Nest
 * que os outros — middleware de contexto (idioma, relógio), guarda de sessão e perfil (pelos perfis da rota do
 * núcleo), latência simulada, transação `required` nos que escrevem, filtro de exceções — e só então a função da
 * rota (`run(ctx)`) roda, com um `Ctx` montado do pedido do Express. A `Response` que ela devolve é escrita depois do
 * commit (`WebResponseInterceptor`).
 */
import { All, Controller, Inject, Module, Req, Res, SetMetadata } from '@nestjs/common';
import { failure, json, type Ctx, type Server } from 'petshop-core';
import { RequestContext } from '../request-context';
import type { PetshopRequest } from '../request-context.middleware';
import { CORE_SERVER } from '../tokens';
import { apiPath, CORE_ADAPTER, coreMatchOf } from './core-routes';

@Controller()
export class CoreRoutesController {
  constructor(@Inject(CORE_SERVER) private readonly server: Server) {}

  @All('*path')
  @SetMetadata(CORE_ADAPTER, true)
  async handle(@Req() req: PetshopRequest, @Res() _res: unknown): Promise<Response> {
    const state = RequestContext.current();
    const path = apiPath(req);
    const match = coreMatchOf(req);
    if (match === 'method') return failure(405, 'metodo', state.i18n.t('server.method', { method: req.method, path }));
    if (!match) return failure(404, 'nao_encontrado', state.i18n.t('server.routeNotFound', { method: req.method, path }));
    const request = toFetchRequest(req);
    const url = new URL(request.url);
    const ctx: Ctx = { request, url, params: match.params, query: url.searchParams, data: state.data, server: this.server, user: state.user!, i18n: state.i18n };
    const result = await match.route.run(ctx);
    if (result instanceof Response) return result;
    return result === undefined ? new Response(null, { status: 204 }) : json(result);
  }
}

/** O pedido do Express como `Request` (Fetch), com o corpo já lido pelo middleware. */
function toFetchRequest(req: PetshopRequest): Request {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  const body = req.method === 'GET' || req.method === 'HEAD' || !req.rawBody?.length ? undefined : new Uint8Array(req.rawBody);
  return new Request(new URL(req.originalUrl, `http://${req.headers.host ?? 'localhost'}`), { method: req.method, headers, ...(body && { body }) });
}

@Module({ controllers: [CoreRoutesController] })
export class CoreRoutesModule {}
