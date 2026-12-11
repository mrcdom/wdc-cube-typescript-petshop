/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Dashboard: period picker and the stack of reorderable cards (↑ ↓ ✕). Each card type is a scope with its own
 * view; the frame (title and the arranging actions) is shared. Occupancy as a gauge, goal as a ring, revenue as
 * bars, campaigns as a rotating banner, best sellers as a cloud, stock alerts and upcoming visits.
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

/** Registers the dashboard views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(DashboardScope, DashboardView);
  rv(ScheduleCardScope, AgendaCardView);
  rv(SalesCardScope, SalesCardView);
  rv(GoalCardScope, GoalCardView);
  rv(CampaignsCardScope, CampaignsCardView);
  rv(ProductsCardScope, ProductsCardView);
  rv(AlertsCardScope, AlertsCardView);
}
