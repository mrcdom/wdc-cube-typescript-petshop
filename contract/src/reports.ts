/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Painel e relatórios: movidos para `petshop-api` (assunto `reports`). Reexportados aqui enquanto houver assunto não
 * convertido; o painel é especializado com a linha da agenda (`VisitRow`, ainda daqui).
 */

export type { BasketReport, GraphReport, ReferralsReport, ReportName, ReportTree, TableReport, TreeReport } from 'petshop-api';

/** Resposta de `/painel`. Dinheiro em centavos; razões de 0 a 1. */
export type { DashboardData } from 'petshop-api';
