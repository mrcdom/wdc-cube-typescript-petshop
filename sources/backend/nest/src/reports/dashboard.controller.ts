/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/dashboard` (subject `reports`; see `reports.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { DashboardGet } from 'petshop-shared-api';
import { DashboardGetImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('dashboard')
export class DashboardController {
  @Get()
  @Action(DashboardGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new DashboardGetImpl(), session, input);
  }
}
