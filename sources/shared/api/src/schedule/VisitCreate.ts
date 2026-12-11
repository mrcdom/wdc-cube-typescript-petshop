/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /visits` — agenda um atendimento (profissional, horário de funcionamento e conflito conferidos). Gerente,
 * recepção e veterinário. 201 com a linha do atendimento.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type NewVisit, type VisitRow } from './schedule_types';

/** Agenda um atendimento. */
export class VisitCreate extends RestAction<VisitCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/visits' };
  static override readonly profiles: RestProfiles = ['manager', 'receptionist', 'veterinarian'] satisfies Profile[];

  /** O pedido de agendamento; substitui o corpo. */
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
  /** O corpo do pedido. */
  export type Fields = NewVisit;

  export interface Outcome extends RestOutcome {
    /** O atendimento criado (situação `scheduled`). */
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
