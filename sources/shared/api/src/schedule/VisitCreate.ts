/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits` — schedules a visit (professional, opening hours and conflicts checked). Manager,
 * receptionist and veterinarian. 201 with the visit row.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type NewVisit, type VisitRow } from './schedule_types';

/** Schedules a visit. */
export class VisitCreate extends RestAction<VisitCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/visits' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];

  /** The scheduling request; replaces the body. */
  fields(fields: VisitCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): VisitCreate.Outcome {
    return this.decoded(reply, { visit: reply.body as VisitRow });
  }

  override encode(outcome: VisitCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.visit };
  }
}

export namespace VisitCreate {
  /** The request body. */
  export type Fields = NewVisit;

  export interface Outcome extends RestOutcome {
    /** The created visit (status `scheduled`). */
    visit: VisitRow;
  }

  export const Errors = {
    Invalid: ScheduleErrors.Invalid,
    NotYourUnit: ScheduleErrors.NotYourUnit,
    PetMissing: ScheduleErrors.PetMissing,
    Past: ScheduleErrors.Past,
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
