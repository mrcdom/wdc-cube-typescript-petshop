/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Units tab (map) of the Reports.
 */
import { type TableReport } from 'petshop-shared-api';
import { formatMoney } from '../../../../domain/index';
import { UnitsReportScope } from './report-tab.scope';
import type { ReportsKeys } from './reports.key';
import type { ReportsPresenter } from './reports.presenter';
import { MAP_METRICS } from './tabs';
import { loadReport } from './report-tab.helpers';
import { ReportTabPresenter, type TabContext } from './report-tab.presenter';

/** Units tab (map). */
export class UnitsTab extends ReportTabPresenter<UnitsReportScope> {
  constructor(owner: ReportsPresenter) {
    super(owner, () => new UnitsReportScope());
  }

  protected override bind(scope: UnitsReportScope): void {
    scope.onMetric = this.action(async (metric: string) => {
      const known = MAP_METRICS.find((m) => m === metric);
      if (!known || known === this.scope.metric) return;
      this.scope.metric = known;
      this.updateHistory();
    });
  }

  protected override readParameters(keys: ReportsKeys): void {
    this.scope.metric = keys.mapMetric;
  }

  override publishParameters(keys: ReportsKeys): void {
    keys.mapMetric = this.scope.metric;
  }

  protected fetch({ period }: TabContext) {
    // the map is network-wide (the user's units)
    return loadReport<TableReport<{ id: string; state: string; customers: number; revenue: number }>>('states', null, period);
  }

  protected fill(data: unknown): void {
    const report = data as TableReport<{ id: string; state: string; customers: number; revenue: number }>;
    this.scope.states = report.rows.map((row) => ({ ...row, revenueLabel: formatMoney(row.revenue) }));
  }
}
