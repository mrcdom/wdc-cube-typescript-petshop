/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/breeds` (subject `pets`; see `pets.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { BreedQuery } from 'petshop-shared-api';
import { BreedQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('breeds')
export class BreedsController {
  @Get()
  @Action(BreedQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new BreedQueryResource(deps), session, input);
  }
}
