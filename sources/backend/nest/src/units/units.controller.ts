/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/unidades` (assunto `units`; ver `units.module.ts`).
 */
import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { UnitGet, UnitQuery, UnitUpdate } from 'petshop-shared-api';
import { UnitGetResource, UnitQueryResource, UnitUpdateResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

@Controller('unidades')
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
    // o corpo vai como veio (o Resource confere que é um objeto e valida os campos)
    return execute(new UnitUpdateResource(deps).id(id).changes(body as UnitUpdate.Fields), session);
  }
}
