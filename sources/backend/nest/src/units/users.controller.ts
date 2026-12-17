/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/users` (subject `units`; see `units.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import { UserCreate, UserDelete, UserGet, UserQuery, UserUpdate } from 'petshop-shared-api';
import { UserCreateImpl, UserDeleteImpl, UserGetImpl, UserQueryImpl, UserUpdateImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('users')
export class UsersController {
  @Get()
  @Action(UserQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UserQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(UserGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UserGetImpl(), session, input);
  }

  @Post()
  @Action(UserCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UserCreateImpl(), session, input);
  }

  @Put(':id')
  @Action(UserUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UserUpdateImpl(), session, input);
  }

  @Delete(':id')
  @Action(UserDelete)
  remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new UserDeleteImpl(), session, input);
  }
}
