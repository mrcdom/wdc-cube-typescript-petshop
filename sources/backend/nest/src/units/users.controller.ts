/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/users` (subject `units`; see `units.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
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
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('users')
export class UsersController {
  @Get()
  @Action(UserQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UserQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(UserGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UserGetResource(deps), session, input);
  }

  @Post()
  @Action(UserCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UserCreateResource(deps), session, input);
  }

  @Put(':id')
  @Action(UserUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UserUpdateResource(deps), session, input);
  }

  @Delete(':id')
  @Action(UserDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new UserDeleteResource(deps), session, input);
  }
}
