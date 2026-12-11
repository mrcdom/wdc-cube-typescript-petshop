/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/reports` (subject `reports`; see `reports.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { ReportGet, ReportQuery } from 'petshop-shared-api';
import { ReportGetResource, ReportQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('reports')
export class ReportsController {
  @Get()
  @Action(ReportQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ReportQueryResource(deps), session, input);
  }

  @Get(':name')
  @Action(ReportGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new ReportGetResource(deps), session, input);
  }
}
