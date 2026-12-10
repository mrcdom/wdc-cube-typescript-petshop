/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * A infraestrutura dos controladores por ações. Um controlador por assunto; cada método:
 *
 *   @Put(':id')
 *   @Action(UnitUpdate)                                   // rota pública ou perfis: lidos da ação pela guarda
 *   update(@CurrentSession() session: ServerSession,      // token, usuário validado, idioma, relógio
 *          @Deps() deps: ResourceDeps,                    // os dados no contexto do pedido e o servidor
 *          @Param('id', IdPipe) id: number,
 *          @Body() body: unknown): Promise<Response> {
 *     return execute(new UnitUpdateResource(deps).id(id).changes(body as UnitChanges), session);
 *   }
 *
 * `execute` roda o Resource e devolve a `Response` do Outcome (`encode` da ação: estado, cabeçalhos, JSON ou
 * arquivo). Quem a escreve no Express é o `WebResponseInterceptor`, o mais de fora, depois do commit da transação;
 * por isso `@Action` também diz ao Nest que a resposta não é dele (o mesmo efeito de um `@Res()`).
 */
import { createParamDecorator, Res, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { RestActionClass } from 'petshop-shared-api';
import { responseOf, ServerSession, type Resource, type ResourceDeps } from 'petshop-backend-resources';
import { RequestContext } from './request-context';

/** Metadado: a ação que o método atende (a guarda lê `profiles`; a simulação, `simulated`). */
export const ACTION = 'petshop:action';

/** O método atende a ação dada: perfis pela ação; a resposta é escrita pelo interceptador, depois do commit. */
export function Action(action: Pick<RestActionClass, 'name' | 'route' | 'profiles' | 'simulated'>): MethodDecorator {
  return (target, key, descriptor) => {
    SetMetadata(ACTION, action)(target, key, descriptor);
    // um `@Res()` depois do último parâmetro declarado: o Nest passa a resposta como argumento extra (ignorado)
    // e deixa de responder sozinho
    const handler = descriptor.value as unknown as (...args: unknown[]) => unknown;
    Res()(target, key, handler.length);
  };
}

/** Parâmetro: a `ServerSession` do pedido (cabeçalhos, usuário validado pela guarda, relógio do servidor). */
export const CurrentSession = createParamDecorator((_: unknown, context: ExecutionContext): ServerSession => {
  const req = context.switchToHttp().getRequest<Request>();
  const state = RequestContext.current();
  return new ServerSession({ authorization: req.headers.authorization, acceptLanguage: req.headers['accept-language'] }, state.user, state.server);
});

/** Parâmetro: as dependências dos Resources (os dados no contexto do pedido e o servidor). */
export const Deps = createParamDecorator((): ResourceDeps => {
  const state = RequestContext.current();
  return { data: state.data, server: state.server };
});

/** Roda o Resource e devolve a resposta do seu Outcome. */
export async function execute<R extends Resource>(resource: R, session: ServerSession): Promise<Response> {
  return responseOf(resource.encode(await resource.run(session)));
}

/**
 * A consulta do pedido nos parâmetros da ação, como veio (texto; nome repetido = lista): o mesmo que o worker faz.
 * O Resource lê e valida (400 com o nome do parâmetro); por isso as listas com muitos filtros não passam um a um
 * pelos métodos fluentes, que são tipados para o cliente. Ausentes (`undefined`) ficam de fora.
 */
export function withQuery<R extends Resource>(resource: R, query: Record<string, unknown>): R {
  for (const [name, value] of Object.entries(query)) {
    if (typeof value === 'string') resource.queryParams[name] = value;
    else if (Array.isArray(value)) resource.queryParams[name] = value.map(String);
  }
  return resource;
}
