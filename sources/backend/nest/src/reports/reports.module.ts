/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Painel e relatórios (assunto `reports`). A consulta (unidade, período e os parâmetros de cada relatório) vai como
 * veio para a ação; o Resource a confere.
 */
import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { ReportsController } from './reports.controller';

@Module({ controllers: [DashboardController, ReportsController] })
export class ReportsModule {}
