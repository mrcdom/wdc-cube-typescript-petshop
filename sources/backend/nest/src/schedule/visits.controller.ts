/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/visits` (subject `schedule`; see `schedule.module.ts`).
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

@Controller('visits')
export class VisitsController {
  @Get()
  @Action(VisitQuery)
  list(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Query('unit') unit: QueryValue,
    @Query('from') from: QueryValue,
    @Query('to') to: QueryValue,
    @Query('professional') professional: QueryValue,
    @Query('kind') kind: QueryValue,
    @Query('status') status: QueryValue,
  ): Promise<Response> {
    return execute(withQuery(new VisitQueryResource(deps), { unit, from, to, professional, kind, status }), session);
  }

  @Get('free-slots')
  @Action(FreeSlotQuery)
  free(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Query('unit') unit: QueryValue,
    @Query('date') date: QueryValue,
    @Query('services') services: QueryValue,
    @Query('professional') professional: QueryValue,
  ): Promise<Response> {
    return execute(withQuery(new FreeSlotQueryResource(deps), { unit, date, services, professional }), session);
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

  @Post(':id/events')
  @Action(VisitEventCreate)
  advance(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new VisitEventCreateResource(deps).id(id).fields(body as VisitEventCreate.Fields), session);
  }
}
