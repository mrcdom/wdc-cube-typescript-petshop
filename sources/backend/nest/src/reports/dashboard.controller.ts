/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/dashboard` (assunto `reports`; ver `reports.module.ts`).
 */
import { Controller, Get, Query } from '@nestjs/common';
import { DashboardGet, type QueryValue } from 'petshop-shared-api';
import { DashboardGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';

type RawQuery = Record<string, QueryValue>;

@Controller('dashboard')
export class DashboardController {
  @Get()
  @Action(DashboardGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: RawQuery): Promise<Response> {
    return execute(withQuery(new DashboardGetResource(deps), query), session);
  }
}
