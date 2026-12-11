/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/dashboard` (subject `reports`; see `reports.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { DashboardGet } from 'petshop-shared-api';
import { DashboardGetResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('dashboard')
export class DashboardController {
  @Get()
  @Action(DashboardGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new DashboardGetResource(deps), session, input);
  }
}
