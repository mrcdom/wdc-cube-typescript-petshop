/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/species` (assunto `pets`; ver `pets.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { SpeciesQuery } from 'petshop-shared-api';
import { SpeciesQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('species')
export class SpeciesController {
  @Get()
  @Action(SpeciesQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new SpeciesQueryResource(deps), session);
  }
}
