/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/cash-registers` (subject `cash`): the day's cash register — opening, movements (withdrawal, deposit) and closing.
 */
import { Controller, Get, Module, Post } from '@nestjs/common';
import { CashMovementCreate, CashRegisterClose, CashRegisterCreate, CashRegisterGet, CashRegisterQuery } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('cash-registers')
export class CashController {
  @Get()
  @Action(CashRegisterQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CashRegisterQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(CashRegisterGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CashRegisterGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(CashRegisterCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CashRegisterCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/movements')
  @Action(CashMovementCreate)
  async move(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CashMovementCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/closing')
  @Action(CashRegisterClose)
  async close(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new CashRegisterClose(), input);
    return replyOf(action, await action.run(session));
  }
}

@Module({ controllers: [CashController] })
export class CashModule {}
