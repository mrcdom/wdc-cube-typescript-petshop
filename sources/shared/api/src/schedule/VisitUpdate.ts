/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PATCH /visits/:id` — remarca (início, profissional, serviços: só agendado ou confirmado; a remarcação entra na
 * linha do tempo) e grava as observações. Só os campos dados.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow } from './schedule_types';

/** Remarca um atendimento ou grava as observações. */
export class VisitUpdate extends RestAction<VisitUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/visits/:id' };

  /** O atendimento. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Novo início. */
  start(start: string): this {
    return this.bodyField('start', start);
  }

  /** Novo profissional. */
  professional(professionalId: number): this {
    return this.bodyField('professionalId', professionalId);
  }

  /** Novos serviços. */
  services(serviceIds: readonly number[]): this {
    return this.bodyField('serviceIds', [...serviceIds]);
  }

  /** As observações. */
  notes(notes: string): this {
    return this.bodyField('notes', notes);
  }

  /** Os campos a gravar; substitui o corpo. */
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
  /** O corpo do pedido (os campos ausentes ficam como estão). */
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
