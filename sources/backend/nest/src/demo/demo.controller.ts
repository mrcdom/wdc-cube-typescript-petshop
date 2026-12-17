/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/_demo` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get, Post, Put } from '@nestjs/common';
import { DemoConfigGet, DemoConfigUpdate, DemoRestore, DemoStateGet } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('_demo')
export class DemoController {
  @Get('config')
  @Action(DemoConfigGet)
  async config(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new DemoConfigGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Put('config')
  @Action(DemoConfigUpdate)
  async updateConfig(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new DemoConfigUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Post('restore')
  @Action(DemoRestore)
  async restore(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new DemoRestore(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('state')
  @Action(DemoStateGet)
  async state(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new DemoStateGet(), input);
    return replyOf(action, await action.run(session));
  }
}
