/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits` — the unit's visits in a date range (inclusive; up to 62 days). A groomer sees their
 * own schedule.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow, type VisitStatus } from './schedule_types';

/** The unit's visits in the range. */
export class VisitQuery extends RestAction<VisitQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/visits' };

  /** The unit (default: the user's first). */
  unit(unitId: number | undefined): this {
    this.queryParams['unit'] = unitId;
    return this;
  }

  /** First day (default: today). */
  from(date: string | undefined): this {
    this.queryParams['from'] = date;
    return this;
  }

  /** Last day (default: the first). */
  to(date: string | undefined): this {
    this.queryParams['to'] = date;
    return this;
  }

  /** Only of one professional. */
  professional(professionalId: number | undefined): this {
    this.queryParams['professional'] = professionalId;
    return this;
  }

  /** Only of one service category (the "type"). */
  category(category: string | undefined): this {
    this.queryParams['kind'] = category || undefined;
    return this;
  }

  /** Only in these statuses (a list or comma-separated text). */
  statuses(statuses: readonly VisitStatus[] | string | undefined): this {
    const text = typeof statuses === 'string' ? statuses : statuses?.join(',');
    this.queryParams['status'] = text || undefined;
    return this;
  }

  protected override decode(reply: RestReply): VisitQuery.Outcome {
    return this.decoded(reply, { visits: reply.body as VisitRow[] });
  }

  override encode(outcome: VisitQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.visits };
  }
}

export namespace VisitQuery {
  export interface Outcome extends RestOutcome {
    /** By start and professional. */
    visits: VisitRow[];
  }

  export const Errors = {
    RangeOrder: ScheduleErrors.RangeOrder,
    RangeMax: ScheduleErrors.RangeMax,
  } as const;
}
