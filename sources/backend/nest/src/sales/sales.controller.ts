/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/sales` (subject `sales`): list, export, POS draft, payment (task) and receipt (file). Each method
 * hands the request (`@Input`) to the action's implementation in the core (`implement`).
 */
import { Controller, Get, Module, Patch, Post } from '@nestjs/common';
import { PaymentAuthorize, SaleCreate, SaleExport, SaleGet, SaleQuery, SaleReceiptGet, SaleUpdate } from 'petshop-shared-api';
import {
  PaymentAuthorizeImpl,
  SaleCreateImpl,
  SaleExportImpl,
  SaleGetImpl,
  SaleQueryImpl,
  SaleReceiptGetImpl,
  SaleUpdateImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('sales')
export class SalesController {
  @Get()
  @Action(SaleQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SaleQueryImpl(), session, input);
  }

  @Get('export')
  @Action(SaleExport)
  exportRows(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SaleExportImpl(), session, input);
  }

  @Post()
  @Action(SaleCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SaleCreateImpl(), session, input);
  }

  @Get(':id')
  @Action(SaleGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SaleGetImpl(), session, input);
  }

  @Patch(':id')
  @Action(SaleUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SaleUpdateImpl(), session, input);
  }

  @Post(':id/payments')
  @Action(PaymentAuthorize)
  pay(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PaymentAuthorizeImpl(), session, input);
  }

  @Get(':id/receipt')
  @Action(SaleReceiptGet)
  receipt(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SaleReceiptGetImpl(), session, input);
  }
}

@Module({ controllers: [SalesController] })
export class SalesModule {}
