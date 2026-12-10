/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/_demo` (assunto `demo`; ver `demo.module.ts`).
 */
import { Body, Controller, Get, Post, Put } from '@nestjs/common';
import { DemoConfigGet, DemoConfigUpdate, DemoRestore, DemoStateGet } from 'petshop-shared-api';
import {
  DemoConfigGetResource,
  DemoConfigUpdateResource,
  DemoRestoreResource,
  DemoStateGetResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('_demo')
export class DemoController {
  @Get('config')
  @Action(DemoConfigGet)
  config(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new DemoConfigGetResource(deps), session);
  }

  @Put('config')
  @Action(DemoConfigUpdate)
  updateConfig(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new DemoConfigUpdateResource(deps).fields(body as DemoConfigUpdate.Fields), session);
  }

  @Post('restaurar')
  @Action(DemoRestore)
  restore(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new DemoRestoreResource(deps), session);
  }

  @Get('estado')
  @Action(DemoStateGet)
  state(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new DemoStateGetResource(deps), session);
  }
}
