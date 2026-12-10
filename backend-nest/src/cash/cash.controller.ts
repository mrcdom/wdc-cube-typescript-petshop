/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/caixas` (assunto `cash`): o caixa do dia — abrir, movimentos (sangria, suprimento) e fechamento.
 */
import { Body, Controller, Get, Module, Param, Post, Query } from '@nestjs/common';
import { CashMovementCreate, CashRegisterClose, CashRegisterCreate, CashRegisterGet, CashRegisterQuery } from 'petshop-api';
import {
  CashMovementCreateResource,
  CashRegisterCloseResource,
  CashRegisterCreateResource,
  CashRegisterGetResource,
  CashRegisterQueryResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-core';
import { Action, CurrentSession, Deps, execute } from '../actions';
import { IdPipe } from '../pipes';
import { withQuery } from '../sales/sales.controller';

@Controller('caixas')
export class CashController {
  @Get()
  @Action(CashRegisterQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new CashRegisterQueryResource(deps), query), session);
  }

  @Get(':id')
  @Action(CashRegisterGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new CashRegisterGetResource(deps).id(id), session);
  }

  @Post()
  @Action(CashRegisterCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new CashRegisterCreateResource(deps).fields(body as CashRegisterCreate.Fields), session);
  }

  @Post(':id/movimentos')
  @Action(CashMovementCreate)
  move(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new CashMovementCreateResource(deps).id(id).fields(body as CashMovementCreate.Fields), session);
  }

  @Post(':id/fechamento')
  @Action(CashRegisterClose)
  close(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new CashRegisterCloseResource(deps).id(id).fields(body as CashRegisterClose.Fields), session);
  }
}

@Module({ controllers: [CashController] })
export class CashModule {}
