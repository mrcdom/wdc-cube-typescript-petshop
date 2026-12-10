/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/usuarios` (assunto `units`; ver `units.module.ts`).
 */
import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { UserCreate, UserDelete, UserGet, UserQuery, UserUpdate } from 'petshop-shared-api';
import {
  UserCreateResource,
  UserDeleteResource,
  UserGetResource,
  UserQueryResource,
  UserUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';

@Controller('usuarios')
export class UsersController {
  @Get()
  @Action(UserQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps): Promise<Response> {
    return execute(new UserQueryResource(deps), session);
  }

  @Get(':id')
  @Action(UserGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new UserGetResource(deps).id(id), session);
  }

  @Post()
  @Action(UserCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new UserCreateResource(deps).fields(body as UserCreate.Fields), session);
  }

  @Put(':id')
  @Action(UserUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new UserUpdateResource(deps).id(id).fields(body as UserUpdate.Fields), session);
  }

  @Delete(':id')
  @Action(UserDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new UserDeleteResource(deps).id(id), session);
  }
}
