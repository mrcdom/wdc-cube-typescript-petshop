/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /visits/:id` — reschedules (start, professional, services: only scheduled or confirmed; the rescheduling goes into the
 * timeline) and saves the notes. Only the given fields.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow } from './schedule_types';

/** Reschedules a visit or saves the notes. */
export class VisitUpdate extends RestAction<VisitUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/visits/:id' };

  /** The visit. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** New start. */
  start(start: string): this {
    return this.bodyField('start', start);
  }

  /** New professional. */
  professional(professionalId: number): this {
    return this.bodyField('professionalId', professionalId);
  }

  /** New services. */
  services(serviceIds: readonly number[]): this {
    return this.bodyField('serviceIds', [...serviceIds]);
  }

  /** The notes. */
  notes(notes: string): this {
    return this.bodyField('notes', notes);
  }

  /** The fields to save; replaces the body. */
  fields(fields: VisitUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): VisitUpdate.Outcome {
    return this.decoded(reply, { visit: reply.body as VisitRow });
  }

  override encode(outcome: VisitUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.visit };
  }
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
