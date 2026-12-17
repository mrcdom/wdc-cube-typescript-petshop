/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * Subject `reports` (resources `/reports` and `/dashboard`): chart-ready aggregates, in three shapes — table
 * (`columns`/`rows`), tree (`tree`) and graph (`nodes`/`links`) —, the dashboard indicators and the subject's errors.
 */
import { restError, RestErrors } from '../rest_error';
import type { VisitRow } from '../schedule/schedule_types';

/** Period codes (`period=`). */
export const REPORT_PERIODS = ['today', '7d', '30d', 'month', '90d', '6m'] as const;
/** Period. */
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

/** The reports the API knows. */
export type ReportName =
  | 'sales-by-unit'
  | 'sales-by-method'
  | 'sales-by-seller'
  | 'states'
  | 'catalog'
  | 'top-products'
  | 'referrals'
  | 'stock-value'
  | 'service-revenue'
  | 'pets-by-species'
  | 'visits-by-weekday'
  | 'bought-together'
  | 'weight';

/** Table report. */
export interface TableReport<Row = Record<string, number | string>> {
  columns: { key: string; label: string }[];
  rows: Row[];
}

/** Report tree node (value: cents or count, depending on the report). */
export interface ReportTree {
  id: string;
  name: string;
  value: number;
  children?: ReportTree[];
}

/** Tree report. */
export interface TreeReport {
  tree: ReportTree;
}

/** Graph report. */
export interface GraphReport<Node, Link> {
  nodes: Node[];
  links: Link[];
}

/** Referrals: who referred whom. */
export type ReferralsReport = GraphReport<{ id: number; name: string; unitId: number; referrals: number }, { source: number; target: number }>;

/** Bought together: the center product and those that sell with it. */
export type BasketReport = GraphReport<{ id: number; name: string; center: boolean }, { source: number; target: number; weight: number }>;

/** A report, in any of the three shapes (the shape comes from the name). */
export type ReportData = TableReport | TreeReport | ReferralsReport | BasketReport;

/** Response of `/dashboard`. Money in cents; ratios from 0 to 1. The upcoming visits are schedule rows. */
export interface DashboardData {
  date: string;
  units: number[];
  visits: { total: number; done: number; inProgress: number; upcoming: number; cancelled: number };
  occupancy: number;
  sales: { count: number; revenue: number; ticket: number };
  goal: { monthly: number; achieved: number; ratio: number };
  daily: { date: string; revenue: number; count: number }[];
  /** `shortName`: kind and brand (without variant or size), or the name, if the product has no line. */
  topProducts: { id: number; name: string; shortName: string; quantity: number; revenue: number }[];
  campaigns: { id: number; title: string; bannerUrl: string }[];
  /** Upcoming visits (up to 8). */
  next: VisitRow[];
  alerts: { lowStock: number; expiring: number };
}

/** The subject's errors (query parameter out of format: the generic `RestErrors.BadRequest`). */
export const ReportErrors = {
  /** The report does not exist. */
  ReportNotFound: restError(404, 'not_found', 'reports.not_found', 'report does not exist'),
  /** The center product (`bought-together`) does not exist, or there was no product sale in the period. */
  ProductNotFound: restError(404, 'not_found', 'reports.product_not_found', 'product does not exist'),
  /** The pet (`weight`) does not exist. */
  PetNotFound: restError(404, 'not_found', 'reports.pet_not_found', 'pet does not exist'),
  /** The requested unit does not exist (the common error). */
  UnitMissing: RestErrors.UnitMissing,
  /** The requested unit is not the user's (the common error). */
  NotYourUnit: RestErrors.NotYourUnit,
} as const;
