/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /dashboard` — the day's indicators, the goal and the period's aggregates (default `30d`), in a single request.
 *
 *   const { dashboard } = await new DashboardGet().unit(1).period('7d').run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ReportErrors, type DashboardData, type ReportPeriod } from './report_types';

/** The dashboard. */
export class DashboardGet extends RestAction<DashboardGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/dashboard' };

  /** The unit (`null`: all of the user's). */
  unit(unitId: number | null): this {
    this.queryParams['unit'] = unitId ?? undefined;
    return this;
  }

  /** The period. */
  period(period: ReportPeriod): this {
    this.queryParams['period'] = period;
    return this;
  }

  protected override decode(reply: RestReply): DashboardGet.Outcome {
    return this.decoded(reply, { dashboard: reply.body as DashboardData });
  }

  override encode(outcome: DashboardGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.dashboard };
  }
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
