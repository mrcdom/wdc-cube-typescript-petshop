/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /services/:id` — changes a service (only the given fields). Managers only.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServiceDraft } from './schedule_types';

/** Changes a service. */
export class ServiceUpdate extends RestAction<ServiceUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/services/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The service. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** New duration (minutes). */
  minutes(minutes: number): this {
    return this.bodyField('minutes', minutes);
  }

  /** The fields to save; replaces the body. */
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
  /** The request body (absent fields stay as they are). */
  export type Fields = Partial<ServiceDraft>;

  export interface Outcome extends RestOutcome {
    service: Service;
  }

  export const Errors = {
    NotFound: ScheduleErrors.ServiceNotFound,
    Invalid: ScheduleErrors.Invalid,
  } as const;
}
