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
  PurchaseOrderCreateResource,
  PurchaseOrderQueryResource,
  PurchaseOrderUpdateResource,
  SupplierCreateResource,
  SupplierDeleteResource,
  SupplierGetResource,
  SupplierQueryResource,
  SupplierUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('suppliers')
export class SuppliersController {
  @Get()
  @Action(SupplierQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SupplierQueryResource(deps), session, input);
  }

  @Get(':id')
  @Action(SupplierGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SupplierGetResource(deps), session, input);
  }

  @Post()
  @Action(SupplierCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SupplierCreateResource(deps), session, input);
  }

  @Put(':id')
  @Action(SupplierUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SupplierUpdateResource(deps), session, input);
  }

  @Delete(':id')
  @Action(SupplierDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new SupplierDeleteResource(deps), session, input);
  }

  @Get(':id/purchase-orders')
  @Action(PurchaseOrderQuery)
  orders(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PurchaseOrderQueryResource(deps), session, input);
  }

  @Post(':id/purchase-orders')
  @Action(PurchaseOrderCreate)
  createOrder(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PurchaseOrderCreateResource(deps), session, input);
  }

  @Put(':id/purchase-orders/:orderId')
  @Action(PurchaseOrderUpdate)
  updateOrder(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new PurchaseOrderUpdateResource(deps), session, input);
  }
}

@Module({ controllers: [SuppliersController] })
export class SuppliersModule {}
