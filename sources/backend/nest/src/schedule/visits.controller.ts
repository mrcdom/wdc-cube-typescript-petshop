/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/visits` (subject `schedule`; see `schedule.module.ts`).
 */
import { Controller, Get, Patch, Post } from '@nestjs/common';
import { FreeSlotQuery, VisitCreate, VisitEventCreate, VisitGet, VisitQuery, VisitUpdate } from 'petshop-shared-api';
import {
  FreeSlotQueryImpl,
  VisitCreateImpl,
  VisitEventCreateImpl,
  VisitGetImpl,
  VisitQueryImpl,
  VisitUpdateImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('visits')
export class VisitsController {
  @Get()
  @Action(VisitQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new VisitQueryImpl(), session, input);
  }

  @Get('free-slots')
  @Action(FreeSlotQuery)
  free(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new FreeSlotQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(VisitGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new VisitGetImpl(), session, input);
  }

  @Post()
  @Action(VisitCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new VisitCreateImpl(), session, input);
  }

  @Patch(':id')
  @Action(VisitUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new VisitUpdateImpl(), session, input);
  }

  @Post(':id/events')
  @Action(VisitEventCreate)
  advance(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new VisitEventCreateImpl(), session, input);
  }
}
