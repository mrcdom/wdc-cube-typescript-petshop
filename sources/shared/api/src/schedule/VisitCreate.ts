/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /visits` — schedules a visit (professional, opening hours and conflicts checked). Manager,
 * receptionist and veterinarian. 201 with the visit row.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type NewVisit, type VisitRow } from './schedule_types';

/** Schedules a visit. */
export class VisitCreate extends RestAction<VisitCreate.Outcome, VisitCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/visits' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];
  static override readonly reply: Reply<VisitCreate.Outcome> = Reply.body('visit');

  // prettier-ignore
  /** The scheduling request. */
  @body(object) fields!: VisitCreate.Fields;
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
