/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Painel e relatórios (assunto `reports`). A consulta (unidade, período e os parâmetros de cada relatório) vai como
 * veio para a ação; o Resource a confere.
 */
import { Controller, Get, Module, Param, Query } from '@nestjs/common';
import { DashboardGet, ReportGet, ReportQuery, type QueryValue, type ReportName } from 'petshop-shared-api';
import { DashboardGetResource, ReportGetResource, ReportQueryResource, type ResourceDeps, type ServerSession } from 'petshop-backend-resources';
import { Action, CurrentSession, Deps, execute, withQuery } from '../actions';

type RawQuery = Record<string, QueryValue>;

@Controller('painel')
export class DashboardController {
  @Get()
  @Action(DashboardGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Query() query: RawQuery): Promise<Response> {
    return execute(withQuery(new DashboardGetResource(deps), query), session);
  }
}

@Controller('relatorios')
export class ReportsController {
  @Get()
  @Action(ReportQuery)
  list(@CurrentSession() session: ServerSession): Promise<Response> {
    return execute(new ReportQueryResource(), session);
  }

  @Get(':nome')
  @Action(ReportGet)
  get(@CurrentSession() session: ServerSession, @Deps() deps: ResourceDeps, @Param('nome') name: string, @Query() query: RawQuery): Promise<Response> {
    return execute(withQuery(new ReportGetResource(deps).name(name as ReportName), query), session);
  }
}

@Module({ controllers: [DashboardController, ReportsController] })
export class ReportsModule {}
