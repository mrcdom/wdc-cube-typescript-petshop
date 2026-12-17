/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/stock` (subject `stock`): the unit's stock levels, the movements, the stock count and the minimum/batch/expiry.
 */
import { Controller, Get, Module, Post, Put } from '@nestjs/common';
import { InventoryCreate, StockLevelUpdate, StockMovementCreate, StockMovementQuery, StockQuery } from 'petshop-shared-api';
import {
  InventoryCreateImpl,
  StockLevelUpdateImpl,
  StockMovementCreateImpl,
  StockMovementQueryImpl,
  StockQueryImpl,
  type ServerSession,
} from 'petshop-backend-business';
import { Action, CurrentSession, implement, Input, type NestInput } from '../actions';

@Controller('stock')
export class StockController {
  @Get()
  @Action(StockQuery)
  list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new StockQueryImpl(), session, input);
  }

  @Get('movements')
  @Action(StockMovementQuery)
  movements(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new StockMovementQueryImpl(), session, input);
  }

  @Post('movements')
  @Action(StockMovementCreate)
  move(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new StockMovementCreateImpl(), session, input);
  }

  @Post('counts')
  @Action(InventoryCreate)
  count(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new InventoryCreateImpl(), session, input);
  }

  @Put(':productId/:unitId')
  @Action(StockLevelUpdate)
  update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    return implement(new StockLevelUpdateImpl(), session, input);
  }
}

@Module({ controllers: [StockController] })
export class StockModule {}
