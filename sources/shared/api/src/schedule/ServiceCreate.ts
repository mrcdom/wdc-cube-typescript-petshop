/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `POST /services` — adds a service (without a color, the category's). Managers only. 201 with the service.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServiceDraft } from './schedule_types';

/** Adds a service. */
export class ServiceCreate extends RestAction<ServiceCreate.Outcome, ServiceCreate> {
  static override readonly route: RestRoute = { method: 'POST', path: '/services' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<ServiceCreate.Outcome> = Reply.body('service');

  // prettier-ignore
  /** The service fields. */
  @body(object) fields!: ServiceCreate.Fields;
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
