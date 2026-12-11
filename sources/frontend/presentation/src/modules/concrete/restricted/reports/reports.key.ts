/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Keys of `/store/reports` (Reports): the place and the names it reads and writes. The active tab and the period
 * belong to the owner; each tab (dedicated child, pattern 9.2) has its own parameters, declared here, with the
 * owner's prefix, and written only by the tab while it is active.
 */
import { readPeriod, type Period } from '../../../../components/period-picker/period';
import { readChoice, readId } from '../../../../domain/index';
import type { RootPresenter } from '../../../root.presenter';
import { RestrictedKeys } from '../restricted.key';
import { DEFAULT_REPORT_PERIOD, DEFAULT_TAB, MAP_METRICS, REPORT_TABS, SALES_METRICS, type MapMetric, type ReportTab, type SalesMetric } from './tabs';

/** Prefix of this file's names — unique in the application. */
const PREFIX = 're';

/** Parameters: go to the address. Local code unique in THIS file. */
const P = {
  /** Tab (report). */
  tab: `${PREFIX}a`,
  /** Period. */
  period: `${PREFIX}b`,
  /** Sales tab: metric of the sellers ranking. */
  metric: `${PREFIX}c`,
  /** Units tab: map metric. */
  mapMetric: `${PREFIX}d`,
  /** Bought together tab: the center product. */
  product: `${PREFIX}e`,
} as const;

/** Keys of `/store/reports`. */
export class ReportsKeys extends RestrictedKeys {
  static override readonly place = RestrictedKeys.place.child('reports', async (app: RootPresenter) => {
    const { ReportsPresenter } = await import('./reports.presenter');
    return new ReportsPresenter(app);
  });

  /** Tab: closed choice; the default stays out of the address. */
  get tab(): ReportTab {
    return readChoice(this._intent.getParameterAsString(P.tab), REPORT_TABS) ?? DEFAULT_TAB;
  }

  set tab(value: ReportTab) {
    this._intent.setParameter(P.tab, value === DEFAULT_TAB ? undefined : value);
  }

  /** Period: closed choice; the default stays out of the address. */
  get period(): Period {
    return readPeriod(this._intent.getParameterAsString(P.period)) ?? DEFAULT_REPORT_PERIOD;
  }

  set period(value: Period) {
    this._intent.setParameter(P.period, value === DEFAULT_REPORT_PERIOD ? undefined : value);
  }

  /** Metric of the sellers ranking; the default (revenue) stays out of the address. */
  get metric(): SalesMetric {
    return readChoice(this._intent.getParameterAsString(P.metric), SALES_METRICS) ?? 'revenue';
  }

  set metric(value: SalesMetric | undefined) {
    this._intent.setParameter(P.metric, value === 'revenue' ? undefined : value);
  }

  /** Map metric; the default (revenue) stays out of the address. */
  get mapMetric(): MapMetric {
    return readChoice(this._intent.getParameterAsString(P.mapMetric), MAP_METRICS) ?? 'revenue';
  }

  set mapMetric(value: MapMetric | undefined) {
    this._intent.setParameter(P.mapMetric, value === 'revenue' ? undefined : value);
  }

  /** Center product (Bought together): positive id, or `undefined` (the best seller). */
  get product(): number | undefined {
    return readId(this._intent.getParameterAsString(P.product));
  }

  set product(value: number | undefined) {
    this._intent.setParameter(P.product, value);
  }
}
