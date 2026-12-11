/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/breeds` (subject `pets`; see `pets.module.ts`).
 */
import { Controller, Get, Query } from '@nestjs/common';
import { BreedQuery } from 'petshop-shared-api';
import { BreedQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';

@Controller('breeds')
export class BreedsController {
  @Get()
  @Action(BreedQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new BreedQueryResource(deps), query), session);
  }
}
