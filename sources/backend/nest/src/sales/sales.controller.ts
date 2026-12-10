/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `/vendas` (assunto `sales`): lista, exportação, rascunho do PDV, pagamento (tarefa) e recibo (arquivo). Cada método
 * instancia o Resource do núcleo, passa caminho, consulta e corpo pela ação e devolve o Outcome (`execute`).
 */
import { Body, Controller, Get, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { PaymentAuthorize, SaleCreate, SaleExport, SaleGet, SaleQuery, SaleReceiptGet, SaleUpdate } from 'petshop-shared-api';
import {
  PaymentAuthorizeResource,
  SaleCreateResource,
  SaleExportResource,
  SaleGetResource,
  SaleQueryResource,
  SaleReceiptGetResource,
  SaleUpdateResource,
  type ResourceDeps,
  type ServerSession,
} from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';
import { IdPipe } from '../pipes';

@Controller('vendas')
export class SalesController {
  @Get()
  @Action(SaleQuery)
  list(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new SaleQueryResource(deps), query), session);
  }

  @Get('exportacao')
  @Action(SaleExport)
  exportRows(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: Record<string, unknown>): Promise<Response> {
    return execute(withQuery(new SaleExportResource(deps), query), session);
  }

  @Post()
  @Action(SaleCreate)
  create(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Body() body: unknown): Promise<Response> {
    return execute(new SaleCreateResource(deps).fields(body as SaleCreate.Fields), session);
  }

  @Get(':id')
  @Action(SaleGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new SaleGetResource(deps).id(id), session);
  }

  @Patch(':id')
  @Action(SaleUpdate)
  update(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new SaleUpdateResource(deps).id(id).changes(body as SaleUpdate.Fields), session);
  }

  @Post(':id/pagamentos')
  @Action(PaymentAuthorize)
  pay(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number, @Body() body: unknown): Promise<Response> {
    return execute(new PaymentAuthorizeResource(deps).id(id).fields(body as PaymentAuthorize.Fields), session);
  }

  @Get(':id/recibo')
  @Action(SaleReceiptGet)
  receipt(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('id', IdPipe) id: number): Promise<Response> {
    return execute(new SaleReceiptGetResource(deps).id(id), session);
  }
}

@Module({ controllers: [SalesController] })
export class SalesModule {}
