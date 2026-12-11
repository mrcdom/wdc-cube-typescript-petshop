/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/visits` (subject `schedule`; see `schedule.module.ts`).
 */
import { Controller, Get, Patch, Post } from '@nestjs/common';
import { FreeSlotQuery, VisitCreate, VisitEventCreate, VisitGet, VisitQuery, VisitUpdate } from 'petshop-shared-api';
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
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('visits')
export class VisitsController {
  @Get()
  @Action(VisitQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new VisitQueryResource(deps), session, input);
  }

  @Get('free-slots')
  @Action(FreeSlotQuery)
  free(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new FreeSlotQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(VisitGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new VisitGetResource(deps), session, input);
  }

  @Post()
  @Action(VisitCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new VisitCreateResource(deps), session, input);
  }

  @Patch(':id')
  @Action(VisitUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new VisitUpdateResource(deps), session, input);
  }

  @Post(':id/events')
  @Action(VisitEventCreate)
  advance(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new VisitEventCreateResource(deps), session, input);
  }
}
