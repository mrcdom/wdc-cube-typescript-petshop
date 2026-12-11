/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/:id` — a visit.
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow } from './schedule_types';

/** A visit. */
export class VisitGet extends RestAction<VisitGet.Outcome, VisitGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/visits/:id' };
  static override readonly reply: Reply<VisitGet.Outcome> = Reply.body('visit');

  // prettier-ignore
  /** The visit. */
  @path('id', id) id!: number;
}

export namespace VisitGet {
  export interface Outcome extends RestOutcome {
    visit: VisitRow;
  }

  export const Errors = {
    NotFound: ScheduleErrors.VisitNotFound,
  } as const;
}
