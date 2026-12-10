/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/agenda` (assunto `schedule`; ver `schedule.module.ts`).
 */
import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { FreeSlotQuery, VisitCreate, VisitEventCreate, VisitGet, VisitQuery, VisitUpdate, type QueryValue } from 'petshop-shared-api';
import {
  FreeSlotQueryResource,
  VisitCreateResource,
  VisitEventCreateResource,
  VisitGetResource,
  VisitQueryResource,
  VisitUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';
import { IdPipe } from '../pipes';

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
