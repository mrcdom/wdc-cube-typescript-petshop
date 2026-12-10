/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /agenda/:id/eventos` — avança a situação do atendimento (a máquina de situações) e registra o evento na
 * linha do tempo. 201 com a linha do atendimento.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow, type VisitStatus } from './schedule_types';

/** Avança a situação de um atendimento. */
export class VisitEventCreate extends RestAction<VisitEventCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/agenda/:id/eventos' };

  /** O atendimento. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** A nova situação. */
  status(status: VisitStatus): this {
    return this.bodyField('status', status);
  }

  /** Observação do evento. */
  note(note: string): this {
    return this.bodyField('note', note);
  }

  /** Os campos do evento; substitui o corpo. */
  fields(fields: VisitEventCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): VisitEventCreate.Outcome {
    return this.decoded(reply, { visit: reply.body as VisitRow });
  }

  override encode(outcome: VisitEventCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.visit };
  }
}

export namespace VisitEventCreate {
  /** O corpo do pedido. */
  export interface Fields {
    status: VisitStatus;
    note?: string;
  }

  export interface Outcome extends RestOutcome {
    /** O atendimento com a nova situação. */
    visit: VisitRow;
  }

  export const Errors = {
    NotFound: ScheduleErrors.VisitNotFound,
    Invalid: ScheduleErrors.Invalid,
    Transition: ScheduleErrors.Transition,
  } as const;
}
