/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/sessao` (assunto `session`): entrar, a sessão do token, sair e recuperar a senha. Cada método instancia o
 * Resource do núcleo com as dependências, passa o que veio no pedido pela forma fluente da ação e devolve o Outcome
 * como resposta (`execute`). Perfis e rota pública vêm da ação (`@Action`).
 */
import { Body, Controller, Delete, Get, Module, Post } from '@nestjs/common';
import { SessionCreate, SessionDelete, SessionGet, SessionRecover } from 'petshop-shared-api';
import {
  SessionCreateResource,
  SessionDeleteResource,
  SessionGetResource,
  SessionRecoverResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('sessao')
export class SessionController {
  @Post()
  @Action(SessionCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    // o corpo vai como veio: o Resource o lê com tolerância (malformado = vazio = 422)
    return execute(new SessionCreateResource(deps).fields(body as SessionCreate.Fields), session);
  }

  @Get()
  @Action(SessionGet)
  current(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new SessionGetResource(deps), session);
  }

  @Delete()
  @Action(SessionDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new SessionDeleteResource(deps), session);
  }

  @Post('recuperar')
  @Action(SessionRecover)
  recover(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new SessionRecoverResource(deps).fields(body as SessionRecover.Fields), session);
  }
}

@Module({ controllers: [SessionController] })
export class SessionModule {}
