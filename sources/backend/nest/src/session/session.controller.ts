/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/session` (subject `session`): sign in, the token's session, sign out and password recovery. Each method
 * fills the action from what came in the request (`filled`), runs it (its listener: the implementation in the core)
 * and returns its Outcome as the response (`replyOf`). Profiles and public route come from the action (`@Action`).
 */
import { Controller, Delete, Get, Module, Post } from '@nestjs/common';
import { SessionCreate, SessionDelete, SessionGet, SessionRecover } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('session')
export class SessionController {
  @Post()
  @Action(SessionCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SessionCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Get()
  @Action(SessionGet)
  async current(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SessionGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Delete()
  @Action(SessionDelete)
  async remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SessionDelete(), input);
    return replyOf(action, await action.run(session));
  }

  @Post('recover')
  @Action(SessionRecover)
  async recover(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SessionRecover(), input);
    return replyOf(action, await action.run(session));
  }
}

@Module({ controllers: [SessionController] })
export class SessionModule {}
