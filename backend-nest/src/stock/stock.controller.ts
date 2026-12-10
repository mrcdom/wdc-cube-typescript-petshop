/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/estoque` (assunto `stock`): o estoque da unidade, os movimentos, o inventário e o mínimo/lote/validade.
 */
import { Body, Controller, Get, Module, Param, Post, Put, Query } from '@nestjs/common';
import { InventoryCreate, StockLevelUpdate, StockMovementCreate, StockMovementQuery, StockQuery } from 'petshop-api';
import {
  InventoryCreateResource,
  StockLevelUpdateResource,
  StockMovementCreateResource,
  StockMovementQueryResource,
  StockQueryResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { withQuery } from '../catalog/query';

@Controller('estoque')
export class StockController {
  @Get()
  @Action(StockQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new StockQueryResource(deps), query), session);
  }

  @Get('movimentos')
  @Action(StockMovementQuery)
  movements(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new StockMovementQueryResource(deps), query), session);
  }

  @Post('movimentos')
  @Action(StockMovementCreate)
  move(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new StockMovementCreateResource(deps).fields(body as StockMovementCreate.Fields), session);
  }

  @Post('inventario')
  @Action(InventoryCreate)
  count(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new InventoryCreateResource(deps).fields(body as InventoryCreate.Fields), session);
  }

  @Put(':produto/:unidade')
  @Action(StockLevelUpdate)
  update(
    @CurrentSession() session: ServerSession,
    @Deps() deps: ResourceDeps,
    @Param('produto') product: string,
    @Param('unidade') unit: string,
    @Body() body: unknown,
  ): Promise<Response> {
    // os ids vão como vieram: o Resource confere a unidade (403) antes do produto (404), como no worker
    const resource = new StockLevelUpdateResource(deps).fields(body as StockLevelUpdate.Fields);
    Object.assign(resource.pathParams, { produto: product, unidade: unit });
    return execute(resource, session);
  }
}

@Module({ controllers: [StockController] })
export class StockModule {}
