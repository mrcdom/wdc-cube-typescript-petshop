/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /services` — adds a service (without a color, the category's). Managers only. 201 with the service.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServiceDraft } from './schedule_types';

/** Adds a service. */
export class ServiceCreate extends RestAction<ServiceCreate.Outcome> {
  static override readonly route: RestRoute = { method: 'POST', path: '/services' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The service fields; replaces the body. */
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
  /** The request body (`color` optional: without it, the category's). */
  export type Fields = Omit<ServiceDraft, 'color'> & { color?: string };

  export interface Outcome extends RestOutcome {
    service: Service;
  }

  export const Errors = {
    Invalid: ScheduleErrors.Invalid,
  } as const;
}
