/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/units` (subject `units`; see `units.module.ts`).
 */
import { Controller, Get, Put } from '@nestjs/common';
import { UnitGet, UnitQuery, UnitUpdate } from 'petshop-shared-api';
import { UnitGetResource, UnitQueryResource, UnitUpdateResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('units')
export class UnitsController {
  @Get()
  @Action(UnitQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UnitQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(UnitGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UnitGetResource(deps), session, input);
  }

  @Put(':id')
  @Action(UnitUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UnitUpdateResource(deps), session, input);
  }
}
