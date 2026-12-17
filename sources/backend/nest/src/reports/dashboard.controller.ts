/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/dashboard` (subject `reports`; see `reports.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { DashboardGet } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('dashboard')
export class DashboardController {
  @Get()
  @Action(DashboardGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new DashboardGet(), input);
    return replyOf(action, await action.run(session));
  }
}
