/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Creates the Reports tab by name (in a separate file: the tabs extend `ReportTabPresenter`).
 */
import type { ReportsPresenter } from './reports.presenter';
import { type ReportTab } from './tabs';
import type { ReportTabPresenter } from './report-tab.presenter';
import { BasketTab } from './basket-tab.presenter';
import { ReferralsTab } from './referrals-tab.presenter';
import { SalesTab } from './sales-tab.presenter';
import { ServicesTab } from './services-tab.presenter';
import { TreeTab } from './tree-tab.presenter';
import { UnitsTab } from './units-tab.presenter';

/** Creates the tab. */
export function createTab(tab: ReportTab, owner: ReportsPresenter): ReportTabPresenter {
  switch (tab) {
    case 'sales':
      return new SalesTab(owner);
    case 'units':
      return new UnitsTab(owner);
    case 'services':
      return new ServicesTab(owner);
    case 'catalog':
    case 'top':
    case 'stock':
    case 'pets':
      return new TreeTab(owner, tab);
    case 'referrals':
      return new ReferralsTab(owner);
    case 'basket':
      return new BasketTab(owner);
  }
}
