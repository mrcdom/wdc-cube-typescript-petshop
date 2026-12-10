/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Superfície pública da área `reports` (subcaminho do pacote).
 */
export {
  BasketReportScope,
  ReferralsReportScope,
  ReportTabScope,
  SalesReportScope,
  ServicesReportScope,
  TreeReportScope,
  UnitsReportScope,
  type BasketNode,
  type ChartNode,
  type ChartSeries,
  type ChartSlice,
  type ReferralNode,
  type StateRow,
  type WeekRow,
} from './report-tab.scope';
export { ReportsApi, type ReportName, type ReportTree } from './reports.api';
export { ReportsKeys } from './reports.key';
export { ReportsPresenter } from './reports.presenter';
export { ReportsScope, type ReportTabOption } from './reports.scope';
export { REPORT_TAB_LABELS, REPORT_TABS, type MapMetric, type ReportTab, type SalesMetric } from './tabs';
