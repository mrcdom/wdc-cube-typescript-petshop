/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `/stock` (subject `stock`): the unit's stock levels, the movements, the stock count and the minimum/batch/expiry.
 */
import { Controller, Get, Module, Post, Put } from '@nestjs/common';
import { InventoryCreate, StockLevelUpdate, StockMovementCreate, StockMovementQuery, StockQuery } from 'petshop-shared-api';
import { type ServerSession } from 'petshop-backend-business';
import { Action, CurrentSession, filled, Input, type NestInput, replyOf } from '../actions';

@Controller('stock')
export class StockController {
  @Get()
  @Action(StockQuery)
  async list(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new StockQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Get('movements')
  @Action(StockMovementQuery)
  async movements(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new StockMovementQuery(), input);
    return replyOf(action, await action.run(session));
  }

  @Post('movements')
  @Action(StockMovementCreate)
  async move(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new StockMovementCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Post('counts')
  @Action(InventoryCreate)
  async count(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new InventoryCreate(), input);
    return replyOf(action, await action.run(session));
  }

  @Put(':productId/:unitId')
  @Action(StockLevelUpdate)
  async update(@CurrentSession() session: ServerSession, @Input() input: NestInput): Promise<Response> {
    const action = filled(new StockLevelUpdate(), input);
    return replyOf(action, await action.run(session));
  }
}

@Module({ controllers: [StockController] })
export class StockModule {}
