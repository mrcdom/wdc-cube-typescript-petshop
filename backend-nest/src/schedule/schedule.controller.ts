/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Agenda e serviços (assunto `schedule`). Um controlador por prefixo; cada método instancia o Resource do núcleo
 * com as dependências, passa caminho, consulta e corpo pela forma fluente da ação e devolve o Outcome como resposta
 * (`execute`). Os perfis vêm da ação (`@Action`); as regras e a validação, do Resource. As rotas fixas vêm antes das
 * com parâmetro (`livres` antes de `:id`, `categorias` e `precos` antes de `:id`).
 */
import { Body, Controller, Get, Module, Param, Patch, Post, Put, Query } from '@nestjs/common';
import {
  FreeSlotQuery,
  ServiceCategoryQuery,
  ServiceCreate,
  ServicePriceUpdate,
  ServiceQuery,
  ServiceUpdate,
  VisitCreate,
  VisitEventCreate,
  VisitGet,
  VisitQuery,
  VisitUpdate,
  type QueryValue,
} from 'petshop-api';
import {
  FreeSlotQueryResource,
  ServiceCategoryQueryResource,
  ServiceCreateResource,
  ServicePriceUpdateResource,
  ServiceQueryResource,
  ServiceUpdateResource,
  VisitCreateResource,
  VisitEventCreateResource,
  VisitGetResource,
  VisitQueryResource,
  VisitUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

/** Os parâmetros da consulta como vieram (texto; o Resource os valida, igual no worker). */
function withQuery<R extends { queryParams: Record<string, QueryValue> }>(resource: R, query: Record<string, QueryValue>): R {
  Object.assign(resource.queryParams, query);
  return resource;
}

@Controller('agenda')
export class VisitsController {
  @Get()
  @Action(VisitQuery)
  list(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Query('unidade') unidade: QueryValue,
    @Query('de') de: QueryValue,
    @Query('ate') ate: QueryValue,
    @Query('profissional') profissional: QueryValue,
    @Query('tipo') tipo: QueryValue,
    @Query('situacao') situacao: QueryValue,
  ): Promise<Response> {
    return execute(withQuery(new VisitQueryResource(deps), { unidade, de, ate, profissional, tipo, situacao }), session);
  }

  @Get('livres')
  @Action(FreeSlotQuery)
  free(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Query('unidade') unidade: QueryValue,
    @Query('data') data: QueryValue,
    @Query('servicos') servicos: QueryValue,
    @Query('profissional') profissional: QueryValue,
  ): Promise<Response> {
    return execute(withQuery(new FreeSlotQueryResource(deps), { unidade, data, servicos, profissional }), session);
  }

  @Get(':id')
  @Action(VisitGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new VisitGetResource(deps).id(id), session);
  }

  @Post()
  @Action(VisitCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new VisitCreateResource(deps).fields(body as VisitCreate.Fields), session);
  }

  @Patch(':id')
  @Action(VisitUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new VisitUpdateResource(deps).id(id).fields(body as VisitUpdate.Fields), session);
  }

  @Post(':id/eventos')
  @Action(VisitEventCreate)
  advance(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new VisitEventCreateResource(deps).id(id).fields(body as VisitEventCreate.Fields), session);
  }
}

@Controller('servicos')
export class ServicesController {
  @Get('categorias')
  @Action(ServiceCategoryQuery)
  categories(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new ServiceCategoryQueryResource(deps), session);
  }

  @Get()
  @Action(ServiceQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query('categoria') categoria: QueryValue): Promise<Response> {
    return execute(withQuery(new ServiceQueryResource(deps), { categoria }), session);
  }

  @Post()
  @Action(ServiceCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new ServiceCreateResource(deps).fields(body as ServiceCreate.Fields), session);
  }

  @Patch('precos')
  @Action(ServicePriceUpdate)
  prices(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    // o corpo vai como veio (o Resource confere que é uma lista)
    const resource = new ServicePriceUpdateResource(deps);
    resource.body = body;
    return execute(resource, session);
  }

  @Put(':id')
  @Action(ServiceUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new ServiceUpdateResource(deps).id(id).fields(body as ServiceUpdate.Fields), session);
  }
}

@Module({ controllers: [VisitsController, ServicesController] })
export class ScheduleModule {}
