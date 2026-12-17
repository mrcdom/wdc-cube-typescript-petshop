/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/sales` (subject `sales`): list, export, POS draft, payment (task) and receipt (file). Each method
 * fills the action from the request (`filled`), runs it (its listener: the implementation in the core) and returns
 * its Outcome as the response (`replyOf`).
 */
import { Controller, Get, Module, Patch, Post } from '@nestjs/common';
import { PaymentAuthorize, SaleCreate, SaleExport, SaleGet, SaleQuery, SaleReceiptGet, SaleUpdate } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('sales')
export class SalesController {
  @Get()
  @Action(SaleQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SaleQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('export')
  @Action(SaleExport)
  async exportRows(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SaleExport(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(SaleCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SaleCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(SaleGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SaleGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Patch(':id')
  @Action(SaleUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SaleUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/payments')
  @Action(PaymentAuthorize)
  async pay(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PaymentAuthorize(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id/receipt')
  @Action(SaleReceiptGet)
  async receipt(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SaleReceiptGet(), input);
    return replyOf(action, await action.run(session));
  }
}

@Module({ controllers: [SalesController] })
export class SalesModule {}
