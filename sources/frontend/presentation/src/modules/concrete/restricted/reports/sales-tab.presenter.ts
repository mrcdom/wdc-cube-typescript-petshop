/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Aba Vendas dos Relatórios.
 */
import { type TableReport } from 'petshop-shared-api';
import { formatMoney } from '../../../../domain/index';
import { SalesReportScope } from './report-tab.scope';
import type { ReportsKeys } from './reports.key';
import type { ReportsPresenter } from './reports.presenter';
import { SALES_METRICS } from './tabs';
import { loadReport, percent, count, dayMonth } from './report-tab.helpers';
import { ReportTabPresenter, type TabContext } from './report-tab.presenter';

/** Aba Vendas. */
export class SalesTab extends ReportTabPresenter<SalesReportScope> {
  constructor(owner: ReportsPresenter) {
    super(owner, () => new SalesReportScope());
  }

  protected override bind(scope: SalesReportScope): void {
    scope.onMetric = this.action(async (metric: string) => {
      const known = SALES_METRICS.find((m) => m === metric);
      if (!known || known === this.scope.metric) return;
      this.scope.metric = known; // os dois valores já estão em mãos: só a escolha muda
      this.refillSellers();
      this.updateHistory();
    });
  }

  protected override readParameters(keys: ReportsKeys): void {
    if (this.scope.metric === keys.metric) return;
    this.scope.metric = keys.metric;
    this.refillSellers();
  }

  override publishParameters(keys: ReportsKeys): void {
    keys.metric = this.scope.metric;
  }

  private sellersRaw: { seller: string; value: number; count: number }[] = [];

  protected async fetch({ unit, period }: TabContext) {
    return Promise.all([
      // a comparação entre unidades é da rede toda
      loadReport<TableReport>('vendas-por-unidade', null, period),
      loadReport<TableReport<{ label: string; value: number }>>('vendas-por-forma', unit, period),
      loadReport<TableReport<{ seller: string; value: number; count: number }>>('vendas-por-vendedor', unit, period),
    ]);
  }

  protected fill(data: unknown): void {
    const [byUnit, byMethod, bySeller] = data as Awaited<ReturnType<SalesTab['fetch']>>;
    const series = byUnit.columns.filter((c) => c.key !== 'date').map((c) => ({ key: c.key, name: c.label }));
    this.scope.series = series;
    this.scope.rows = byUnit.rows.map((row) => {
      const line: Record<string, number | string> = { label: dayMonth(String(row['date'])) };
      for (const s of series) line[s.key] = Number(row[s.key]) / 100; // em reais
      return line;
    });
    const total = byMethod.rows.reduce((sum, row) => sum + row.value, 0);
    this.scope.totalLabel = formatMoney(total);
    this.scope.methods = byMethod.rows
      .filter((row) => row.value > 0)
      .map((row) => ({ label: row.label, value: row.value, valueLabel: `${formatMoney(row.value)} (${percent(row.value, total)})` }));
    this.sellersRaw = bySeller.rows;
    this.refillSellers();
  }

  private refillSellers(): void {
    const byCount = this.scope.metric === 'vendas';
    this.scope.sellers = this.sellersRaw
      .map((row) => ({
        label: row.seller,
        value: byCount ? row.count : row.value,
        valueLabel: byCount ? count(row.count, 'sales') : formatMoney(row.value),
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }
}
