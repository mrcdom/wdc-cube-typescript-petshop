/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/cash-registers` (subject `cash`): the day's cash register — opening, movements (withdrawal, deposit) and closing.
 */
import { Controller, Get, Module, Post } from '@nestjs/common';
import { CashMovementCreate, CashRegisterClose, CashRegisterCreate, CashRegisterGet, CashRegisterQuery } from 'petshop-shared-api';
import {
  CashMovementCreateResource,
  CashRegisterCloseResource,
  CashRegisterCreateResource,
  CashRegisterGetResource,
  CashRegisterQueryResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('cash-registers')
export class CashController {
  @Get()
  @Action(CashRegisterQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CashRegisterQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(CashRegisterGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CashRegisterGetResource(deps), session, input);
  }

  @Post()
  @Action(CashRegisterCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CashRegisterCreateResource(deps), session, input);
  }

  @Post(':id/movements')
  @Action(CashMovementCreate)
  move(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CashMovementCreateResource(deps), session, input);
  }

  @Post(':id/closing')
  @Action(CashRegisterClose)
  close(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new CashRegisterCloseResource(deps), session, input);
  }
}

@Module({ controllers: [CashController] })
export class CashModule {}
