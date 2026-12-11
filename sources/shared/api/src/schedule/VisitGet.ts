/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /visits/:id` — um atendimento.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type VisitRow } from './schedule_types';

/** Um atendimento. */
export class VisitGet extends RestAction<VisitGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/visits/:id' };

  /** O atendimento. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): VisitGet.Outcome {
    return this.decoded(reply, { visit: reply.body as VisitRow });
  }

  override encode(outcome: VisitGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.visit };
  }
}

export namespace VisitGet {
  export interface Outcome extends RestOutcome {
    visit: VisitRow;
  }

  export const Errors = {
    NotFound: ScheduleErrors.VisitNotFound,
  } as const;
}
