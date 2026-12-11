/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Painel: seletor de período e a pilha de cartões reordenáveis (↑ ↓ ✕). Cada tipo de cartão é um scope com a sua
 * view; a moldura (título e as ações de arrumar) é comum. Ocupação em mostrador, meta em anel, faturamento em
 * barras, campanhas em banner rotativo, mais vendidos em nuvem, alertas de estoque e próximos atendimentos.
 */
import type { ViewFactory } from 'wdc-cube-solid';
import {
  ScheduleCardScope,
  AlertsCardScope,
  CampaignsCardScope,
  DashboardScope,
  GoalCardScope,
  ProductsCardScope,
  SalesCardScope,
} from 'petshop-frontend-presentation/dashboard';
import { DashboardView } from './v-dashboard/v-dashboard';
import { AgendaCardView } from './v-dashboard/v-agenda-card';
import { SalesCardView } from './v-dashboard/v-sales-card';
import { GoalCardView } from './v-dashboard/v-goal-card';
import { CampaignsCardView } from './v-dashboard/v-campaigns-card';
import { ProductsCardView } from './v-dashboard/v-products-card';
import { AlertsCardView } from './v-dashboard/v-alerts-card';
import './dashboard.css';

export { DashboardView } from './v-dashboard/v-dashboard';
export { AgendaCardView } from './v-dashboard/v-agenda-card';
export { SalesCardView } from './v-dashboard/v-sales-card';
export { GoalCardView } from './v-dashboard/v-goal-card';
export { CampaignsCardView } from './v-dashboard/v-campaigns-card';
export { ProductsCardView } from './v-dashboard/v-products-card';
export { AlertsCardView } from './v-dashboard/v-alerts-card';

/** Registra as views do painel. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(DashboardScope, DashboardView);
  rv(ScheduleCardScope, AgendaCardView);
  rv(SalesCardScope, SalesCardView);
  rv(GoalCardScope, GoalCardView);
  rv(CampaignsCardScope, CampaignsCardView);
  rv(ProductsCardScope, ProductsCardView);
  rv(AlertsCardScope, AlertsCardView);
}
