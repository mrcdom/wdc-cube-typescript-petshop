/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Bought together tab of the Reports.
 */
import { type BasketReport } from 'petshop-shared-api';
import { Scope } from 'wdc-cube';
import { BasketReportScope } from './report-tab.scope';
import type { ReportsKeys } from './reports.key';
import type { ReportsPresenter } from './reports.presenter';
import { loadReport } from './report-tab.helpers';
import { ReportTabPresenter, type TabContext } from './report-tab.presenter';

/** Bought together tab. */
export class BasketTab extends ReportTabPresenter<BasketReportScope> {
  /** Requested center product (in the journal). */
  private readonly product = Scope.property<number | undefined>(this.scope, undefined);

  constructor(owner: ReportsPresenter) {
    super(owner, () => new BasketReportScope());
  }

  protected override bind(scope: BasketReportScope): void {
    scope.onCenter = this.action(async (id: number) => {
      if (!Number.isInteger(id) || id <= 0 || id === this.product()) return;
      this.product(id);
      this.updateHistory();
      this.reload();
    });
  }

  protected override readParameters(keys: ReportsKeys): void {
    this.product(keys.product);
  }

  override publishParameters(keys: ReportsKeys): void {
    keys.product = this.product();
  }

  protected override signature(): string {
    return `${super.signature()}|${this.product() ?? ''}`;
  }

  protected fetch({ unit, period }: TabContext) {
    const product = this.product();
    return loadReport<BasketReport>('bought-together', unit, period, product || undefined);
  }

  protected fill(data: unknown): void {
    const report = data as BasketReport;
    this.scope.nodes = report.nodes.map((node) => ({
      id: node.id,
      name: node.name,
      shortName: node.name.split(' ').slice(0, 4).join(' '),
      center: node.center,
      weight: report.links.find((link) => link.target === node.id)?.weight ?? 0,
    }));
    this.scope.centerName = report.nodes.find((node) => node.center)?.name ?? '';
  }
}
