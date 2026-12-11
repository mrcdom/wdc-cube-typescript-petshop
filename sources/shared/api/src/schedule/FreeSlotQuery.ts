/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/free-slots` — the free slots for the services on the date (every 15 minutes), of one professional or
 * of all those of the profile that provides the services.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import { ScheduleErrors, type FreeSlot } from './schedule_types';

/** The free slots. */
export class FreeSlotQuery extends RestAction<FreeSlotQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/visits/free-slots' };

  /** The unit (default: the user's first). */
  unit(unitId: number | undefined): this {
    this.queryParams['unit'] = unitId;
    return this;
  }

  /** The date (default: today). */
  date(date: string | undefined): this {
    this.queryParams['date'] = date;
    return this;
  }

  /** The visit's services. */
  services(serviceIds: readonly number[]): this {
    this.queryParams['services'] = serviceIds.join(',');
    return this;
  }

  /** Only of one professional. */
  professional(professionalId: number | undefined): this {
    this.queryParams['professional'] = professionalId;
    return this;
  }

  protected override decode(reply: RestReply): FreeSlotQuery.Outcome {
    return this.decoded(reply, { slots: reply.body as FreeSlot[] });
  }

  override encode(outcome: FreeSlotQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.slots };
  }
}

export namespace FreeSlotQuery {
  export interface Outcome extends RestOutcome {
    /** Empty when the unit is closed. */
    slots: FreeSlot[];
  }

  export const Errors = {
    ServicesParam: ScheduleErrors.ServicesParam,
    ServiceRequired: ScheduleErrors.ServiceRequired,
    ServiceMissing: ScheduleErrors.ServiceMissing,
    MixedProfessionals: ScheduleErrors.MixedProfessionals,
  } as const;
}
