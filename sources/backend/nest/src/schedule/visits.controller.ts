/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/visits` (subject `schedule`; see `schedule.module.ts`).
 */
import { Controller, Get, Patch, Post } from '@nestjs/common';
import { FreeSlotQuery, VisitCreate, VisitEventCreate, VisitGet, VisitQuery, VisitUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('visits')
export class VisitsController {
  @Get()
  @Action(VisitQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new VisitQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('free-slots')
  @Action(FreeSlotQuery)
  async free(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new FreeSlotQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(VisitGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new VisitGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(VisitCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new VisitCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Patch(':id')
  @Action(VisitUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new VisitUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/events')
  @Action(VisitEventCreate)
  async advance(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new VisitEventCreate(), input);
    return replyOf(action, await action.run(session));
  }
}
