/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits` — the unit's visits in a date range (inclusive; up to 62 days). A groomer sees their
 * own schedule.
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { text, id, day, list, asText } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow, type VisitStatus } from './schedule_types';

/** The unit's visits in the range. */
export class VisitQuery extends RestAction<VisitQuery.Outcome, VisitQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/visits' };
  static override readonly reply: Reply<VisitQuery.Outcome> = Reply.body('visits');

  // prettier-ignore
  /** The unit (default: the user's first). */
  @query('unit', id)             unit?: number;
  // prettier-ignore
  /** First day (default: today). */
  @query('from', day)            from?: string;
  // prettier-ignore
  /** Last day (default: the first). */
  @query('to', day)              to?: string;
  // prettier-ignore
  /** Only of one professional. */
  @query('professional', id)     professional?: number;
  // prettier-ignore
  /** Only of one service category (the "type"). */
  @query('kind', text)           category?: string;
  // prettier-ignore
  /** Only in these statuses. */
  @query('status', list(asText)) statuses?: readonly VisitStatus[];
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
