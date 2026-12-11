/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/stock` (subject `stock`): the unit's stock levels, the movements, the stock count and the minimum/batch/expiry.
 */
import { Body, Controller, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
import { InventoryCreate, StockLevelUpdate, StockMovementCreate, StockMovementQuery, StockQuery } from 'petshop-shared-api';
import {
  InventoryCreateResource,
  StockLevelUpdateResource,
  StockMovementCreateResource,
  StockMovementQueryResource,
  StockQueryResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';

@Controller('stock')
export class StockController {
  @Get()
  @Action(StockQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new StockQueryResource(deps), query), session);
  }

  @Get('movements')
  @Action(StockMovementQuery)
  movements(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new StockMovementQueryResource(deps), query), session);
  }

  @Post('movements')
  @Action(StockMovementCreate)
  move(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new StockMovementCreateResource(deps).fields(body as StockMovementCreate.Fields), session);
  }

  @Post('counts')
  @Action(InventoryCreate)
  count(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new InventoryCreateResource(deps).fields(body as InventoryCreate.Fields), session);
  }

  @Put(':productId/:unitId')
  @Action(StockLevelUpdate)
  update(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Param('productId') product: string,
    @Param('unitId') unit: string,
    @Body() body: unknown,
  ): Promise<Response> {
    // the ids go as they came: the Resource checks the unit (403) before the product (404), as in the worker
    const resource = new StockLevelUpdateResource(deps).fields(body as StockLevelUpdate.Fields);
    Object.assign(resource.pathParams, { productId: product, unitId: unit });
    return execute(resource, session);
  }
}

@Module({ controllers: [StockController] })
export class StockModule {}
