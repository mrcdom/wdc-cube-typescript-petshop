/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Reports tab with a tree: catalog, best sellers, stock or pets.
 */
import { type ReportName, type TreeReport } from 'petshop-shared-api';
import { formatMoney } from '../../../../domain/index';
import { t } from '../../../../i18n/i18n';
import { TreeReportScope, type TreeKind } from './report-tab.scope';
import type { ReportsPresenter } from './reports.presenter';
import { loadReport, count, chartTree } from './report-tab.helpers';
import { ReportTabPresenter, type TabContext } from './report-tab.presenter';

/** The report of each tree. */
const REPORT_OF: Record<TreeKind, ReportName> = {
  catalog: 'catalog',
  top: 'top-products',
  stock: 'stock-value',
  pets: 'pets-by-species',
};

/**
 * Tab with a tree: catalog (sales per product), best sellers (the top products of each top category), stock (tied-up
 * value) or pets (served per breed).
 */
export class TreeTab extends ReportTabPresenter<TreeReportScope> {
  constructor(
    owner: ReportsPresenter,
    private readonly kind: TreeKind,
  ) {
    super(owner, () => {
      const scope = new TreeReportScope();
      scope.kind = kind;
      scope.caption = t(`reports.captions.${kind}`);
      return scope;
    });
  }

  protected fetch({ unit, period }: TabContext) {
    return loadReport<TreeReport>(REPORT_OF[this.kind], unit, period);
  }

  protected fill(data: unknown): void {
    const { tree } = data as TreeReport;
    const format = this.kind === 'pets' ? (n: number) => count(n, 'pets') : formatMoney;
    this.scope.tree = chartTree(tree, format);
    this.scope.totalLabel = format(tree.value);
  }
}
