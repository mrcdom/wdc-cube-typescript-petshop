/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/users` (subject `units`; see `units.module.ts`).
 */
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import { UserCreate, UserDelete, UserGet, UserQuery, UserUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('users')
export class UsersController {
  @Get()
  @Action(UserQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UserQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(UserGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UserGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(UserCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UserCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(UserUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UserUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Delete(':id')
  @Action(UserDelete)
  async remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new UserDelete(), input);
    return replyOf(action, await action.run(session));
  }
}
