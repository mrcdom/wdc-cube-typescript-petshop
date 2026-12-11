/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * As abas de Relatórios (o vocabulário do endereço) e as escolhas fechadas de cada uma.
 */
import { t } from '../../../../i18n/i18n';
import type { Period } from '../../../../components/period-picker/period';

/** Ids das abas, na ordem da barra. */
export const REPORT_TABS = ['sales', 'units', 'services', 'pets', 'catalog', 'stock', 'referrals', 'basket'] as const;

/** Aba de relatório. */
export type ReportTab = (typeof REPORT_TABS)[number];

/** Nome de cada aba. */
export const REPORT_TAB_LABELS: Record<ReportTab, string> = {
  get sales() {
    return t('reports.tabs.sales');
  },
  get units() {
    return t('reports.tabs.units');
  },
  get services() {
    return t('reports.tabs.services');
  },
  get pets() {
    return t('reports.tabs.pets');
  },
  get catalog() {
    return t('reports.tabs.catalog');
  },
  get stock() {
    return t('reports.tabs.stock');
  },
  get referrals() {
    return t('reports.tabs.referrals');
  },
  get basket() {
    return t('reports.tabs.basket');
  },
};

/** Aba de quem não escolheu. */
export const DEFAULT_TAB: ReportTab = 'sales';

/** Período de quem não escolheu. */
export const DEFAULT_REPORT_PERIOD: Period = '30d';

/** Métrica do ranking de vendedores (aba Vendas). */
export const SALES_METRICS = ['revenue', 'sales'] as const;
/** Métrica do ranking de vendedores. */
export type SalesMetric = (typeof SALES_METRICS)[number];

/** Métrica do mapa (aba Unidades). */
export const MAP_METRICS = ['revenue', 'customers'] as const;
/** Métrica do mapa. */
export type MapMetric = (typeof MAP_METRICS)[number];
