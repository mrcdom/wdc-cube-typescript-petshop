/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `PUT /services/:id` — altera um serviço (só os campos dados). Só gerentes.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServiceDraft } from './schedule_types';

/** Altera um serviço. */
export class ServiceUpdate extends RestAction<ServiceUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/services/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** O serviço. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Nova duração (minutos). */
  minutes(minutes: number): this {
    return this.bodyField('minutes', minutes);
  }

  /** Os campos a gravar; substitui o corpo. */
  fields(fields: ServiceUpdate.Fields): this {
    this.body = fields;
    return this;
  }

  protected override decode(reply: RestReply): ServiceUpdate.Outcome {
    return this.decoded(reply, { service: reply.body as Service });
  }

  override encode(outcome: ServiceUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.service };
  }
}

export namespace ServiceUpdate {
  /** O corpo do pedido (os campos ausentes ficam como estão). */
  export type Fields = Partial<ServiceDraft>;

  export interface Outcome extends RestOutcome {
    service: Service;
  }

  export const Errors = {
    NotFound: ScheduleErrors.ServiceNotFound,
    Invalid: ScheduleErrors.Invalid,
  } as const;
}
