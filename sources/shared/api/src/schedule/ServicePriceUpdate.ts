/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PATCH /services/prices` — saves the price table of several services at once (the body is the list). Managers
 * only.
 */
import { RestAction } from '../rest_action';
import { body } from '../rest_fields';
import { Reply } from '../rest_reply';
import { array } from '../codecs/index';
import type { BodyCodec } from '../rest_codec';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { ScheduleErrors, type Service, type ServicePrices } from './schedule_types';

/** The list of prices: only each service's id and prices travel (a row may carry more); read as a list. */
const priceList: BodyCodec<ServicePriceUpdate.Fields> = {
  encode: (list) => list.map((item) => ({ id: item.id, prices: item.prices })),
  decode: (value) => array.decode(value) as ServicePriceUpdate.Fields | undefined,
};

/** Saves the price table. */
export class ServicePriceUpdate extends RestAction<ServicePriceUpdate.Outcome, ServicePriceUpdate> {
  static override readonly route: RestRoute = { method: 'PATCH', path: '/services/prices' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<ServicePriceUpdate.Outcome> = Reply.body('services');

  // prettier-ignore
  /** The prices of each service. */
  @body(priceList) prices!: ServicePriceUpdate.Fields;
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
