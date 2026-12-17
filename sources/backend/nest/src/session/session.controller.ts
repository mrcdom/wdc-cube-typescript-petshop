/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/session` (subject `session`): sign in, the token's session, sign out and password recovery. Each method
 * hands what came in the request (`@Input`) to the action's implementation in the core (`implement`), which returns
 * its Outcome as the response. Profiles and public route come from the action (`@Action`).
 */
import { Controller, Delete, Get, Module, Post } from '@nestjs/common';
import { SessionCreate, SessionDelete, SessionGet, SessionRecover } from 'petshop-shared-api';
import { SessionCreateImpl, SessionDeleteImpl, SessionGetImpl, SessionRecoverImpl, type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('session')
export class SessionController {
  @Post()
  @Action(SessionCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SessionCreateImpl(), session, input);
  }

  @Get()
  @Action(SessionGet)
  current(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SessionGetImpl(), session, input);
  }

  @Delete()
  @Action(SessionDelete)
  remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SessionDeleteImpl(), session, input);
  }

  @Post('recover')
  @Action(SessionRecover)
  recover(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SessionRecoverImpl(), session, input);
  }
}

@Module({ controllers: [SessionController] })
export class SessionModule {}
