/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /services/:id` — changes a service (only the given fields). Managers only.
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServiceDraft } from './schedule_types';

/** Changes a service. */
export class ServiceUpdate extends RestAction<ServiceUpdate.Outcome, ServiceUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/services/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<ServiceUpdate.Outcome> = Reply.body('service');

  // prettier-ignore
  /** The service. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The fields to save. */
  @body(object)   fields!: ServiceUpdate.Fields;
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
