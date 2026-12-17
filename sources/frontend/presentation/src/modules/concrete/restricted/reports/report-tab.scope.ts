/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Scopes of the Reports tabs (dedicated children). The numbers arrive raw (for the charts to do the
 * math) and, alongside, the display text already formatted (tooltips, totals).
 */
import { Observable, observe, Scope } from 'wdc-cube';
import { t } from '../../../../i18n/i18n';
import type { MapMetric, SalesMetric } from './tabs';

/** Base of the tabs: waiting and load failure. */
@Observable
export abstract class ReportTabScope extends Scope {
  /** Waiting for the server. */
  @observe() loading = true;
  /** The first load already arrived (the following ones do not erase the chart: the new data takes its place). */
  @observe() ready = false;
  /** Failure of the last load. */
  @observe() error = '';

  onRetry = Scope.ASYNC_ACTION;
}

/** Tree node ready for the chart: raw value and the display tooltip. */
export interface ChartNode {
  id: string;
  name: string;
  /** Cents or count, depending on the tab. */
  value: number;
  /** The value for display ("R$ 12.345,00" or "1.234 pets"). */
  valueLabel: string;
  /** The share of the total ("18%"). */
  shareLabel: string;
  /** "Rações: R$ 12.345,00 (18%)". */
  hint: string;
  children: ChartNode[];
}

/** A line series (unit). */
export interface ChartSeries {
  /** Field in the row. */
  key: string;
  /** Name in the legend. */
  name: string;
}

/** A slice/bar with raw value and text. */
export interface ChartSlice {
  label: string;
  /** Raw value (cents or count). */
  value: number;
  /** Display text of the value. */
  valueLabel: string;
}

/** Sales tab: per unit over time, per payment method, per seller. */
@Observable
export class SalesReportScope extends ReportTabScope {
  /** Series (one per unit). */
  @observe() series: ChartSeries[] = [];
  /** Chart rows: `label` (day) and, per series, the value in reais. */
  @observe() rows: Record<string, number | string>[] = [];
  /** Payment methods. */
  @observe() methods: ChartSlice[] = [];
  /** Sellers (the value follows the metric). */
  @observe() sellers: ChartSlice[] = [];
  /** Metric of the sellers ranking (from the address). */
  @observe() metric: SalesMetric = 'revenue';
  /** Total of the period, for display. */
  @observe() totalLabel = '';

  onMetric = Scope.ASYNC_ACTION_STRING;
}

/** A state of the map. */
export interface StateRow {
  /** Map id (`BR-SP`). */
  id: string;
  state: string;
  customers: number;
  /** Cents. */
  revenue: number;
  revenueLabel: string;
}

/** Units tab: customers and revenue per state, on the map of Brazil. */
@Observable
export class UnitsReportScope extends ReportTabScope {
  @observe() states: StateRow[] = [];
  @observe() metric: MapMetric = 'revenue';

  onMetric = Scope.ASYNC_ACTION_STRING;

  /** Name of the metric, for the legend. */
  get metricLabel(): string {
    return this.metric === 'customers' ? t('reports.units.customers') : t('reports.units.revenueInPeriod');
  }
}

/** The trees of the tree tab: sales per category and product, the best sellers per top category, stock, pets. */
export type TreeKind = 'catalog' | 'top' | 'stock' | 'pets';

/** Tab with a tree (catalog, best sellers, stock, pets). */
@Observable
export class TreeReportScope extends ReportTabScope {
  @observe() tree?: ChartNode;
  /** Total of the root, for display. */
  @observe() totalLabel = '';
  /** Explanation of the chart. */
  @observe() caption = '';
  /** Which chart (the view picks the widget). */
  @observe() kind: TreeKind = 'catalog';
}

/** A week of visits per category. */
export interface WeekRow {
  /** Label (`DD/MM`, the Monday). */
  label: string;
  /** Count per category, in the order of `categories`. */
  values: number[];
}

/** Services tab: revenue category → service → size and visits per week. */
@Observable
export class ServicesReportScope extends ReportTabScope {
  @observe() revenue?: ChartNode;
  @observe() categories: string[] = [];
  @observe() weeks: WeekRow[] = [];
  @observe() totalLabel = '';
}

/** Node of the referrals graph. */
export interface ReferralNode {
  id: number;
  name: string;
  referrals: number;
  /** Referred by them. */
  targets: number[];
}

/** Referrals tab: who referred whom. */
@Observable
export class ReferralsReportScope extends ReportTabScope {
  @observe() nodes: ReferralNode[] = [];
  /** Those who referred the most, for display ("Ana Souza: 4"). */
  @observe() top: string[] = [];
  @observe() summary = '';
}

/** Node of the "bought together" graph. */
export interface BasketNode {
  id: number;
  name: string;
  /** Short name (up to four words), for the label in the graph. */
  shortName: string;
  center: boolean;
  /** Sales in which it went together with the center one (0 at the center). */
  weight: number;
}

/** Bought together tab: the center product and those that go with it. */
@Observable
export class BasketReportScope extends ReportTabScope {
  @observe() nodes: BasketNode[] = [];
  /** Name of the center product. */
  @observe() centerName = '';

  /** Puts another product (by id) at the center. */
  onCenter = Scope.ASYNC_ACTION_NUMBER;
}
