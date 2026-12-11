/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /dashboard` — the day's indicators, the goal and the period's aggregates (default `30d`), in a single request.
 *
 *   const { dashboard } = await new DashboardGet({ unit: 1, period: '7d' }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, choice } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { REPORT_PERIODS, ReportErrors, type DashboardData, type ReportPeriod } from './report_types';

/** The dashboard. */
export class DashboardGet extends RestAction<DashboardGet.Outcome, DashboardGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/dashboard' };
  static override readonly reply: Reply<DashboardGet.Outcome> = Reply.body('dashboard');

  // prettier-ignore
  /** The unit; absent: all of the user's. */
  @query('unit', id)                       unit?: number;
  // prettier-ignore
  /** The period. */
  @query('period', choice(REPORT_PERIODS)) period?: ReportPeriod;
}

export namespace DashboardGet {
  export interface Outcome extends RestOutcome {
    dashboard: DashboardData;
  }

  export const Errors = {
    UnitMissing: ReportErrors.UnitMissing,
    NotYourUnit: ReportErrors.NotYourUnit,
  } as const;
}
