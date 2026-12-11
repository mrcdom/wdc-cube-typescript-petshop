/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/units` (subject `units`; see `units.module.ts`).
 */
import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { UnitGet, UnitQuery, UnitUpdate } from 'petshop-shared-api';
import { UnitGetResource, UnitQueryResource, UnitUpdateResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

@Controller('units')
export class UnitsController {
  @Get()
  @Action(UnitQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new UnitQueryResource(deps), session);
  }

  @Get(':id')
  @Action(UnitGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new UnitGetResource(deps).id(id), session);
  }

  @Put(':id')
  @Action(UnitUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    // the body goes as it came (the Resource checks that it is an object and validates the fields)
    return execute(new UnitUpdateResource(deps).id(id).changes(body as UnitUpdate.Fields), session);
  }
}
