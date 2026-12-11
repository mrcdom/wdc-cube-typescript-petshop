/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/suppliers` (subject `suppliers`): suppliers and their purchase orders.
 */
import { Body, Controller, Delete, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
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
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';
import { IdPipe } from '../pipes';

@Controller('suppliers')
export class SuppliersController {
  @Get()
  @Action(SupplierQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new SupplierQueryResource(deps), query), session);
  }

  @Get(':id')
  @Action(SupplierGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new SupplierGetResource(deps).id(id), session);
  }

  @Post()
  @Action(SupplierCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new SupplierCreateResource(deps).fields(body as SupplierCreate.Fields), session);
  }

  @Put(':id')
  @Action(SupplierUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new SupplierUpdateResource(deps).id(id).fields(body as SupplierUpdate.Fields), session);
  }

  @Delete(':id')
  @Action(SupplierDelete)
  remove(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new SupplierDeleteResource(deps).id(id), session);
  }

  @Get(':id/purchase-orders')
  @Action(PurchaseOrderQuery)
  orders(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new PurchaseOrderQueryResource(deps).supplier(id), session);
  }

  @Post(':id/purchase-orders')
  @Action(PurchaseOrderCreate)
  createOrder(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new PurchaseOrderCreateResource(deps).supplier(id).fields(body as PurchaseOrderCreate.Fields), session);
  }

  @Put(':id/purchase-orders/:orderId')
  @Action(PurchaseOrderUpdate)
  updateOrder(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Param('id', IdPipe) id: number,
    @Param('orderId') order: string,
    @Body() body: unknown,
  ): Promise<Response> {
    // the order goes as it came: the Resource checks the supplier (404) before the order, as in the worker
    const resource = new PurchaseOrderUpdateResource(deps).supplier(id).fields(body as PurchaseOrderUpdate.Fields);
    resource.pathParams['orderId'] = order;
    return execute(resource, session);
  }
}

@Module({ controllers: [SuppliersController] })
export class SuppliersModule {}
