/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/session` (subject `session`): sign in, the token's session, sign out and password recovery. Each method
 * instantiates the core Resource with the dependencies, passes what came in the request through the action's fluent
 * form and returns the Outcome as the response (`execute`). Profiles and public route come from the action
 * (`@Action`).
 */
import { Controller, Delete, Get, Module, Post } from '@nestjs/common';
import { SessionCreate, SessionDelete, SessionGet, SessionRecover } from 'petshop-shared-api';
import {
  SessionCreateResource,
  SessionDeleteResource,
  SessionGetResource,
  SessionRecoverResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('session')
export class SessionController {
  @Post()
  @Action(SessionCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SessionCreateResource(deps), session, input);
  }

  @Get()
  @Action(SessionGet)
  current(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SessionGetResource(deps), session, input);
  }

  @Delete()
  @Action(SessionDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SessionDeleteResource(deps), session, input);
  }

  @Post('recover')
  @Action(SessionRecover)
  recover(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SessionRecoverResource(deps), session, input);
  }
}

@Module({ controllers: [SessionController] })
export class SessionModule {}
