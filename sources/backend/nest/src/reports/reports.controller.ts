/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/reports` (subject `reports`; see `reports.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { ReportGet, ReportQuery } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('reports')
export class ReportsController {
  @Get()
  @Action(ReportQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ReportQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':name')
  @Action(ReportGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new ReportGet(), input);
    return replyOf(action, await action.run(session));
  }
}
