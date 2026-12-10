/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * Cria a aba de Relatórios pelo nome (num arquivo à parte: as abas estendem `ReportTabPresenter`).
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

/** Cria a aba. */
export function createTab(tab: ReportTab, owner: ReportsPresenter): ReportTabPresenter {
  switch (tab) {
    case 'vendas':
      return new SalesTab(owner);
    case 'unidades':
      return new UnitsTab(owner);
    case 'servicos':
      return new ServicesTab(owner);
    case 'catalogo':
    case 'estoque':
    case 'pets':
      return new TreeTab(owner, tab);
    case 'indicacoes':
      return new ReferralsTab(owner);
    case 'cesta':
      return new BasketTab(owner);
  }
}
