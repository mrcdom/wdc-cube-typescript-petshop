/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /services/prices` — saves the price table of several services at once (the body is the list). Managers
 * only.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServicePrices } from './schedule_types';

/** Saves the price table. */
export class ServicePriceUpdate extends RestAction<ServicePriceUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/services/prices' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The prices of each service; replaces the body. */
  prices(list: ServicePriceUpdate.Fields): this {
    this.body = list.map((item) => ({ id: item.id, prices: item.prices }));
    return this;
  }

  protected override decode(reply: RestReply): ServicePriceUpdate.Outcome {
    return this.decoded(reply, { services: reply.body as Service[] });
  }

  override encode(outcome: ServicePriceUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.services };
  }
}

export namespace ServicePriceUpdate {
  /** The request body. */
  export type Fields = readonly ServicePrices[];

  export interface Outcome extends RestOutcome {
    /** The saved services. */
    services: Service[];
  }

  export const Errors = {
    Invalid: ScheduleErrors.Invalid,
    ServiceMissing: ScheduleErrors.ServiceMissing,
  } as const;
}
