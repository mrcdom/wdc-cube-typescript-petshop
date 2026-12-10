/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/categorias` (assunto `catalog`; ver `catalog.module.ts`).
 */
import { Body, Controller, Get, Put } from '@nestjs/common';
import { CategoryQuery, CategoryUpdate } from 'petshop-shared-api';
import { CategoryQueryResource, CategoryUpdateResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';

@Controller('categorias')
export class CategoriesController {
  @Get()
  @Action(CategoryQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new CategoryQueryResource(deps), session);
  }

  @Put()
  @Action(CategoryUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    // o corpo vai como veio (o Resource confere que é uma lista)
    const resource = new CategoryUpdateResource(deps);
    resource.body = body;
    return execute(resource, session);
  }
}
