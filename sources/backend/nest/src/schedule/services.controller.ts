/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/servicos` (assunto `schedule`; ver `schedule.module.ts`).
 */
import { Body, Controller, Get, Param, Patch, Post, Put, Query } from '@nestjs/common';
import { ServiceCategoryQuery, ServiceCreate, ServicePriceUpdate, ServiceQuery, ServiceUpdate, type QueryValue } from 'petshop-shared-api';
import {
  ServiceCategoryQueryResource,
  ServiceCreateResource,
  ServicePriceUpdateResource,
  ServiceQueryResource,
  ServiceUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';
import { IdPipe } from '../pipes';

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
