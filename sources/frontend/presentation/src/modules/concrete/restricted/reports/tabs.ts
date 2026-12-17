/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * The Reports tabs (the address vocabulary) and the closed choices of each one.
 */
import { t } from '../../../../i18n/i18n';
import type { Period } from '../../../../components/period-picker/period';

/** Tab ids, in the bar's order. */
export const REPORT_TABS = ['sales', 'units', 'services', 'pets', 'catalog', 'top', 'stock', 'referrals', 'basket'] as const;

/** Report tab. */
export type ReportTab = (typeof REPORT_TABS)[number];

/** Name of each tab. */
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
  get top() {
    return t('reports.tabs.top');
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

/** Tab for whoever did not choose. */
export const DEFAULT_TAB: ReportTab = 'sales';

/** Period for whoever did not choose. */
export const DEFAULT_REPORT_PERIOD: Period = '30d';

/** Metric of the sellers ranking (Sales tab). */
export const SALES_METRICS = ['revenue', 'sales'] as const;
/** Metric of the sellers ranking. */
export type SalesMetric = (typeof SALES_METRICS)[number];

/** Map metric (Units tab). */
export const MAP_METRICS = ['revenue', 'customers'] as const;
/** Map metric. */
export type MapMetric = (typeof MAP_METRICS)[number];
