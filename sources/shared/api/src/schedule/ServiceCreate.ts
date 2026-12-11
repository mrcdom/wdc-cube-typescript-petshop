/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `POST /services` — inclui um serviço (sem cor, a da categoria). Só gerentes. 201 com o serviço.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServiceDraft } from './schedule_types';

/** Inclui um serviço. */
export class ServiceCreate extends RestAction<ServiceCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/services' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** Os campos do serviço; substitui o corpo. */
  fields(fields: ServiceCreate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): ServiceCreate.Outcome {
    return this.decoded(reply, { service: reply.body as Service });
  }

  override encode(outcome: ServiceCreate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.service };
  }
}

export namespace ServiceCreate {
  /** O corpo do pedido (`color` opcional: sem ela, a da categoria). */
  export type Fields = Omit<ServiceDraft, 'color'> & { color?: string };

  export interface Outcome extends RestOutcome {
    service: Service;
  }

  export const Errors = {
    Invalid: ScheduleErrors.Invalid,
  } as const;
}
