/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reports tab with a tree: catalog, stock or pets.
 */
import { type TreeReport } from 'petshop-shared-api';
import { formatMoney } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { TreeReportScope } from './report-tab.scope';
import type { ReportsPresenter } from './reports.presenter';
import { loadReport, count, chartTree } from './report-tab.helpers';
import { ReportTabPresenter, type TabContext } from './report-tab.presenter';

/** Tab with a tree: catalog (sales per product), stock (tied-up value) or pets (served per breed). */
export class TreeTab extends ReportTabPresenter<TreeReportScope> {
  constructor(
    owner: ReportsPresenter,
    private readonly kind: 'catalog' | 'stock' | 'pets',
  ) {
    super(owner, () => {
      const scope = new TreeReportScope();
      scope.kind = kind;
      scope.caption = t(`reports.captions.${kind}`);
      return scope;
    });
  }

  protected fetch({ unit, period }: TabContext) {
    const name = this.kind === 'catalog' ? 'catalog' : this.kind === 'stock' ? 'stock-value' : 'pets-by-species';
    return loadReport<TreeReport>(name, unit, period);
  }

  protected fill(data: unknown): void {
    const { tree } = data as TreeReport;
    const format = this.kind === 'pets' ? (n: number) => count(n, 'pets') : formatMoney;
    this.scope.tree = chartTree(tree, format);
    this.scope.totalLabel = format(tree.value);
  }
}
