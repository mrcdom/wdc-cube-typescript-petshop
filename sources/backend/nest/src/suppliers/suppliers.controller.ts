/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/suppliers` (subject `suppliers`): suppliers and their purchase orders.
 */
import { Controller, Delete, Get, Module, Post, Put } from '@nestjs/common';
import {
  PurchaseOrderCreate,
  PurchaseOrderQuery,
  PurchaseOrderUpdate,
  SupplierCreate,
  SupplierDelete,
  SupplierGet,
  SupplierQuery,
  SupplierUpdate,
} from 'petshop-shared-api';
import {
  PurchaseOrderCreateImpl,
  PurchaseOrderQueryImpl,
  PurchaseOrderUpdateImpl,
  SupplierCreateImpl,
  SupplierDeleteImpl,
  SupplierGetImpl,
  SupplierQueryImpl,
  SupplierUpdateImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('suppliers')
export class SuppliersController {
  @Get()
  @Action(SupplierQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SupplierQueryImpl(), session, input);
  }

  @Get(':id')
  @Action(SupplierGet)
  get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SupplierGetImpl(), session, input);
  }

  @Post()
  @Action(SupplierCreate)
  create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SupplierCreateImpl(), session, input);
  }

  @Put(':id')
  @Action(SupplierUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SupplierUpdateImpl(), session, input);
  }

  @Delete(':id')
  @Action(SupplierDelete)
  remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new SupplierDeleteImpl(), session, input);
  }

  @Get(':id/purchase-orders')
  @Action(PurchaseOrderQuery)
  orders(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PurchaseOrderQueryImpl(), session, input);
  }

  @Post(':id/purchase-orders')
  @Action(PurchaseOrderCreate)
  createOrder(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PurchaseOrderCreateImpl(), session, input);
  }

  @Put(':id/purchase-orders/:orderId')
  @Action(PurchaseOrderUpdate)
  updateOrder(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new PurchaseOrderUpdateImpl(), session, input);
  }
}

@Module({ controllers: [SuppliersController] })
export class SuppliersModule {}
