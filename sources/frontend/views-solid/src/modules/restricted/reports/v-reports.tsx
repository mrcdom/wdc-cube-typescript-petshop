/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reports: tabs (each one a child scope) and the period picker. Sales (lines per unit, pie of
 * payment methods, bars of salespeople), Units (map of Brazil by state, IBGE mesh, + table),
 * Services (hierarchical revenue + weeks), Pets/Catalog/Stock (sunburst, treemap and icicle over a tree,
 * with the tree grid), Referrals (force graph) and Bought together (radial graph around a product).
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

/** Registers the report views. */
export function registerViews(rv: typeof ViewFactory.register): void {
  rv(ReportsScope, ReportsView);
  rv(SalesReportScope, SalesReportView);
  rv(UnitsReportScope, UnitsReportView);
  rv(TreeReportScope, TreeReportView);
  rv(ServicesReportScope, ServicesReportView);
  rv(ReferralsReportScope, ReferralsReportView);
  rv(BasketReportScope, BasketReportView);
}
