/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/cash-registers` (subject `cash`): the day's cash register — opening, movements (withdrawal, deposit) and closing.
 */
import { Controller, Get, Module, Post } from '@nestjs/common';
import { CashMovementCreate, CashRegisterClose, CashRegisterCreate, CashRegisterGet, CashRegisterQuery } from 'petshop-shared-api';
import {
  CashMovementCreateImpl,
  CashRegisterCloseImpl,
  CashRegisterCreateImpl,
  CashRegisterGetImpl,
  CashRegisterQueryImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('cash-registers')
export class CashController {
  @Get()
  @Action(CashRegisterQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CashRegisterQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(CashRegisterGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CashRegisterGetImpl(), session, input);
  }

  @Post()
  @Action(CashRegisterCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CashRegisterCreateImpl(), session, input);
  }

  @Post(':id/movements')
  @Action(CashMovementCreate)
  move(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CashMovementCreateImpl(), session, input);
  }

  @Post(':id/closing')
  @Action(CashRegisterClose)
  close(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new CashRegisterCloseImpl(), session, input);
  }
}

@Module({ controllers: [CashController] })
export class CashModule {}
