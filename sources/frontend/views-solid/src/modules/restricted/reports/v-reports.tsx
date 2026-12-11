/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Relatórios: abas (cada uma um scope filho) e o seletor de período. Vendas (linhas por unidade, pizza de
 * formas de pagamento, barras de vendedores), Unidades (mapa do Brasil por estado, malha do IBGE, + tabela),
 * Serviços (receita hierárquica + semanas), Pets/Catálogo/Estoque (sunburst, treemap e icicle sobre uma árvore,
 * com a grade em árvore), Indicações (grafo de força) e Comprados juntos (grafo radial em torno de um produto).
 */
import type { ViewFactory } from 'wdc-cube-solid';
import {
  BasketReportScope,
  ReferralsReportScope,
  ReportsScope,
  SalesReportScope,
  ServicesReportScope,
  TreeReportScope,
  UnitsReportScope,
} from 'petshop-frontend-presentation/reports';
import { ReportsView } from './v-reports/v-reports';
import { SalesReportView } from './v-reports/v-sales-report';
import { UnitsReportView } from './v-reports/v-units-report';
import { TreeReportView } from './v-reports/v-tree-report';
import { ServicesReportView } from './v-reports/v-services-report';
import { ReferralsReportView } from './v-reports/v-referrals-report';
import { BasketReportView } from './v-reports/v-basket-report';
import './reports.css';

export { ReportsView } from './v-reports/v-reports';
export { SalesReportView } from './v-reports/v-sales-report';
export { UnitsReportView } from './v-reports/v-units-report';
export { TreeReportView } from './v-reports/v-tree-report';
export { ServicesReportView } from './v-reports/v-services-report';
export { ReferralsReportView } from './v-reports/v-referrals-report';
export { BasketReportView } from './v-reports/v-basket-report';

/** Registra as views de relatórios. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ReportsScope, ReportsView);
  rv(SalesReportScope, SalesReportView);
  rv(UnitsReportScope, UnitsReportView);
  rv(TreeReportScope, TreeReportView);
  rv(ServicesReportScope, ServicesReportView);
  rv(ReferralsReportScope, ReferralsReportView);
  rv(BasketReportScope, BasketReportView);
}
