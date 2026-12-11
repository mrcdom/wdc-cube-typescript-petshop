/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/categories` (subject `catalog`; see `catalog.module.ts`).
 */
import { Controller, Get, Put } from '@nestjs/common';
import { CategoryQuery, CategoryUpdate } from 'petshop-shared-api';
import { CategoryQueryResource, CategoryUpdateResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('categories')
export class CategoriesController {
  @Get()
  @Action(CategoryQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CategoryQueryResource(deps), session, input);
  }

  @Put()
  @Action(CategoryUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CategoryUpdateResource(deps), session, input);
  }
}
