/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aba Serviços dos Relatórios.
 */
import { type TableReport, type TreeReport } from 'petshop-shared-api';
import { formatMoney } from '../../../../domain/index';
import { ServicesReportScope } from './report-tab.scope';
import type { ReportsPresenter } from './reports.presenter';
import { loadReport, dayMonth, chartTree } from './report-tab.helpers';
import { ReportTabPresenter, type TabContext } from './report-tab.presenter';

/** Aba Serviços. */
export class ServicesTab extends ReportTabPresenter<ServicesReportScope> {
  constructor(owner: ReportsPresenter) {
    super(owner, () => new ServicesReportScope());
  }

  protected async fetch({ unit, period }: TabContext) {
    return Promise.all([
      loadReport<TreeReport>('servicos-receita', unit, period),
      loadReport<TableReport>('atendimentos-semana', unit, period),
    ]);
  }

  protected fill(data: unknown): void {
    const [revenue, weekly] = data as Awaited<ReturnType<ServicesTab['fetch']>>;
    this.scope.revenue = chartTree(revenue.tree, formatMoney);
    this.scope.totalLabel = formatMoney(revenue.tree.value);
    const categories = weekly.columns.filter((c) => c.key !== 'week');
    this.scope.categories = categories.map((c) => c.label);
    this.scope.weeks = weekly.rows.map((row) => ({
      label: dayMonth(String(row['week'])),
      values: categories.map((c) => Number(row[c.key])),
    }));
  }
}
