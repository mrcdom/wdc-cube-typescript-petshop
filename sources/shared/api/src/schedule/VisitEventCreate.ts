/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits/:id/events` — advances the visit's status (the status machine) and records the event in the
 * timeline. 201 with the visit row.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow, type VisitStatus } from './schedule_types';

/** Advances a visit's status. */
export class VisitEventCreate extends RestAction<VisitEventCreate.Outcome, VisitEventCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/visits/:id/events' };
  static override readonly reply: Reply<VisitEventCreate.Outcome> = Reply.body('visit');

  // prettier-ignore
  /** The visit. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The event: the new status and a note. */
  @body(object)   fields!: VisitEventCreate.Fields;
}

export namespace VisitEventCreate {
  /** The request body. */
  export interface Fields {
    status: VisitStatus;
    note?: string;
  }

  export interface Outcome extends RestOutcome {
    /** The visit with the new status. */
    visit: VisitRow;
  }

  export const Errors = {
    NotFound: ScheduleErrors.VisitNotFound,
    Invalid: ScheduleErrors.Invalid,
    Transition: ScheduleErrors.Transition,
  } as const;
}
