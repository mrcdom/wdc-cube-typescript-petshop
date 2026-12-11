/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/reports` (subject `reports`; see `reports.module.ts`).
 */
import { Controller, Get, Param, Query } from '@nestjs/common';
import { ReportGet, ReportQuery, type QueryValue, type ReportName } from 'petshop-shared-api';
import { ReportGetResource, ReportQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';

type RawQuery = Record<string, QueryValue>;

@Controller('reports')
export class ReportsController {
  @Get()
  @Action(ReportQuery)
  list(@CurrentSession() session: ServerSession): Promise<Response> {
    return execute(new ReportQueryResource(), session);
  }

  @Get(':name')
  @Action(ReportGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('name') name: string, @Query() query: RawQuery): Promise<Response> {
    return execute(withQuery(new ReportGetResource(deps).name(name as ReportName), query), session);
  }
}
