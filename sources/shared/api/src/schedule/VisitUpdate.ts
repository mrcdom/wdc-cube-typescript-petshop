/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /visits/:id` — reschedules (start, professional, services: only scheduled or confirmed; the rescheduling goes into the
 * timeline) and saves the notes. Only the given fields.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow } from './schedule_types';

/** Reschedules a visit or saves the notes. */
export class VisitUpdate extends RestAction<VisitUpdate.Outcome, VisitUpdate> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/visits/:id' };
  static override readonly reply: Reply<VisitUpdate.Outcome> = Reply.body('visit');

  // prettier-ignore
  /** The visit. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to save: start, professional, services, notes. */
  @body(object)   fields!: VisitUpdate.Fields;
}

export namespace VisitUpdate {
  /** The request body (absent fields stay as they are). */
  export type Fields = Partial<{ start: string; professionalId: number; serviceIds: number[]; notes: string }>;

  export interface Outcome extends RestOutcome {
    visit: VisitRow;
  }

  export const Errors = {
    NotFound: ScheduleErrors.VisitNotFound,
    Invalid: ScheduleErrors.Invalid,
    MoveStatus: ScheduleErrors.MoveStatus,
    ServiceRequired: ScheduleErrors.ServiceRequired,
    ServiceMissing: ScheduleErrors.ServiceMissing,
    MixedProfessionals: ScheduleErrors.MixedProfessionals,
    ProfessionalMissing: ScheduleErrors.ProfessionalMissing,
    NotProvided: ScheduleErrors.NotProvided,
    Closed: ScheduleErrors.Closed,
    OutsideHours: ScheduleErrors.OutsideHours,
    NotWorking: ScheduleErrors.NotWorking,
    Overlap: ScheduleErrors.Overlap,
  } as const;
}
