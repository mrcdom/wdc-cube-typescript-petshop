/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/stock` (subject `stock`): the unit's stock levels, the movements, the stock count and the minimum/batch/expiry.
 */
import { Controller, Get, Module, Post, Put } from '@nestjs/common';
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
import { Action, CurrentSession, Deps, execute, Input, type NestInput } from '../actions';

@Controller('stock')
export class StockController {
  @Get()
  @Action(StockQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new StockQueryResource(deps), session, input);
  }

  @Get('movements')
  @Action(StockMovementQuery)
  movements(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new StockMovementQueryResource(deps), session, input);
  }

  @Post('movements')
  @Action(StockMovementCreate)
  move(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new StockMovementCreateResource(deps), session, input);
  }

  @Post('counts')
  @Action(InventoryCreate)
  count(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new InventoryCreateResource(deps), session, input);
  }

  @Put(':productId/:unitId')
  @Action(StockLevelUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Input() input: NestInput): Promise<Response> {
    return execute(new StockLevelUpdateResource(deps), session, input);
  }
}

@Module({ controllers: [StockController] })
export class StockModule {}
