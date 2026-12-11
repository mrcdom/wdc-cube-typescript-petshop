/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/_demo` (subject `demo`; see `demo.module.ts`).
 */
import { Controller, Get, Post, Put } from '@nestjs/common';
import { DemoConfigGet, DemoConfigUpdate, DemoRestore, DemoStateGet } from 'petshop-shared-api';
import {
  DemoConfigGetResource,
  DemoConfigUpdateResource,
  DemoRestoreResource,
  DemoStateGetResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('_demo')
export class DemoController {
  @Get('config')
  @Action(DemoConfigGet)
  config(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new DemoConfigGetResource(deps), session, input);
  }

  @Put('config')
  @Action(DemoConfigUpdate)
  updateConfig(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new DemoConfigUpdateResource(deps), session, input);
  }

  @Post('restore')
  @Action(DemoRestore)
  restore(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new DemoRestoreResource(deps), session, input);
  }

  @Get('state')
  @Action(DemoStateGet)
  state(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new DemoStateGetResource(deps), session, input);
  }
}
