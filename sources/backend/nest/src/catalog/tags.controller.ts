/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/tags` (assunto `catalog`; ver `catalog.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { TagQuery } from 'petshop-shared-api';
import { TagQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('tags')
export class TagsController {
  @Get()
  @Action(TagQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new TagQueryResource(deps), session);
  }
}
