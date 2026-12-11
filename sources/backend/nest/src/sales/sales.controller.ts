/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/sales` (subject `sales`): list, export, POS draft, payment (task) and receipt (file). Each method instantiates
 * the core Resource, passes path, query and body through the action and returns the Outcome (`execute`).
 */
import { Controller, Get, Module, Patch, Post } from '@nestjs/common';
import { PaymentAuthorize, SaleCreate, SaleExport, SaleGet, SaleQuery, SaleReceiptGet, SaleUpdate } from 'petshop-shared-api';
import {
  PaymentAuthorizeResource,
  SaleCreateResource,
  SaleExportResource,
  SaleGetResource,
  SaleQueryResource,
  SaleReceiptGetResource,
  SaleUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('sales')
export class SalesController {
  @Get()
  @Action(SaleQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SaleQueryResource(deps), session, input);
  }

  @Get('export')
  @Action(SaleExport)
  exportRows(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SaleExportResource(deps), session, input);
  }

  @Post()
  @Action(SaleCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SaleCreateResource(deps), session, input);
  }

  @Get(':id')
  @Action(SaleGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SaleGetResource(deps), session, input);
  }

  @Patch(':id')
  @Action(SaleUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SaleUpdateResource(deps), session, input);
  }

  @Post(':id/payments')
  @Action(PaymentAuthorize)
  pay(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PaymentAuthorizeResource(deps), session, input);
  }

  @Get(':id/receipt')
  @Action(SaleReceiptGet)
  receipt(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SaleReceiptGetResource(deps), session, input);
  }
}

@Module({ controllers: [SalesController] })
export class SalesModule {}
