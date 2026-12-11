/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /visits/free-slots` — the free slots for the services on the date (every 15 minutes), of one professional or
 * of all those of the profile that provides the services.
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, day, list, asNumber } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { ScheduleErrors, type FreeSlot } from './schedule_types';

/** The free slots. */
export class FreeSlotQuery extends RestAction<FreeSlotQuery.Outcome, FreeSlotQuery> {
  static override readonly route: RestRoute = { method: 'GET', path: '/visits/free-slots' };
  static override readonly reply: Reply<FreeSlotQuery.Outcome> = Reply.body('slots');

  // prettier-ignore
  /** The unit (default: the user's first). */
  @query('unit', id)                                  unit?: number;
  // prettier-ignore
  /** The date (default: today). */
  @query('date', day)                                 date?: string;
  // prettier-ignore
  /** The visit's services. */
  @query('services', list(asNumber, { empty: true })) services: readonly number[] = [];
  // prettier-ignore
  /** Only of one professional. */
  @query('professional', id)                          professional?: number;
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
