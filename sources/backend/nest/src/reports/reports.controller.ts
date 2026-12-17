/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/reports` (subject `reports`; see `reports.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { ReportGet, ReportQuery } from 'petshop-shared-api';
import { ReportGetImpl, ReportQueryImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('reports')
export class ReportsController {
  @Get()
  @Action(ReportQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ReportQueryImpl(), session, input);
  }

  @Get(':name')
  @Action(ReportGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new ReportGetImpl(), session, input);
  }
}
