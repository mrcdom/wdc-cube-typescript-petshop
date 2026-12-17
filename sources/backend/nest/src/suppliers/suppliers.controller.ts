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
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('suppliers')
export class SuppliersController {
  @Get()
  @Action(SupplierQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SupplierQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id')
  @Action(SupplierGet)
  async get(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SupplierGet(), input);
    return replyOf(action, await action.run(session));
  }

  @Post()
  @Action(SupplierCreate)
  async create(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SupplierCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id')
  @Action(SupplierUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SupplierUpdate(), input);
    return replyOf(action, await action.run(session));
  }

  @Delete(':id')
  @Action(SupplierDelete)
  async remove(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new SupplierDelete(), input);
    return replyOf(action, await action.run(session));
  }

  @Get(':id/purchase-orders')
  @Action(PurchaseOrderQuery)
  async orders(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PurchaseOrderQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Post(':id/purchase-orders')
  @Action(PurchaseOrderCreate)
  async createOrder(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PurchaseOrderCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':id/purchase-orders/:orderId')
  @Action(PurchaseOrderUpdate)
  async updateOrder(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new PurchaseOrderUpdate(), input);
    return replyOf(action, await action.run(session));
  }
}

@Module({ controllers: [SuppliersController] })
export class SuppliersModule {}
