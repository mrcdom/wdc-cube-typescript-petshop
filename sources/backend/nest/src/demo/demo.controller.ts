/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/_demo` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get, Post, Put } from '@nestjs/common';
import { DemoConfigGet, DemoConfigUpdate, DemoRestore, DemoStateGet } from 'petshop-shared-api';
import { DemoConfigGetImpl, DemoConfigUpdateImpl, DemoRestoreImpl, DemoStateGetImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('_demo')
export class DemoController {
  @Get('config')
  @Action(DemoConfigGet)
  config(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new DemoConfigGetImpl(), session, input);
  }

  @Put('config')
  @Action(DemoConfigUpdate)
  updateConfig(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new DemoConfigUpdateImpl(), session, input);
  }

  @Post('restore')
  @Action(DemoRestore)
  restore(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new DemoRestoreImpl(), session, input);
  }

  @Get('state')
  @Action(DemoStateGet)
  state(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new DemoStateGetImpl(), session, input);
  }
}
