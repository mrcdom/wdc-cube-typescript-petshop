/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/tags` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Get } from '@nestjs/common';
import { TagQuery } from 'petshop-shared-api';
import { TagQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('tags')
export class TagsController {
  @Get()
  @Action(TagQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new TagQueryResource(deps), session, input);
  }
}
