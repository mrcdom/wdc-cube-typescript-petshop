/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /units/:id` — changes the name, monthly goal, opening hours and holidays of one of the user's units. Managers only.
 * Absent fields stay as they are. Returns the saved unit.
 *
 *   const { unit } = await new UnitUpdate().id(1).name('São Paulo Centro').monthlyGoal(20_000_000).run(session);
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestProfiles, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors, type Unit, type UnitChanges } from './unit_types';

/** Changes a unit. */
export class UnitUpdate extends RestAction<UnitUpdate.Outcome> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/units/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];

  /** The unit. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  /** Several changes at once (replaces the body; `undefined` fields are not sent). */
  changes(changes: UnitChanges): this {
    this.body = changes;
    return this;
  }

  /** Short name (up to 40 characters). */
  name(name: string): this {
    return this.bodyField('name', name);
  }

  /** Monthly goal, in cents. */
  monthlyGoal(cents: number): this {
    return this.bodyField('monthlyGoal', cents);
  }

  /** Weekly opening hours (7 days, Sunday first; `null` = closed). */
  hours(hours: Unit['hours']): this {
    return this.bodyField('hours', hours);
  }

  /** Holidays (ISO dates). */
  holidays(holidays: readonly string[]): this {
    return this.bodyField('holidays', [...holidays]);
  }

  protected override decode(reply: RestReply): UnitUpdate.Outcome {
    return this.decoded(reply, { unit: reply.body as Unit });
  }

  override encode(outcome: UnitUpdate.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.unit };
  }
}

export namespace UnitUpdate {
  /** The request body. */
  export type Fields = UnitChanges;

  export interface Outcome extends RestOutcome {
    /** The unit as it now stands. */
    unit: Unit;
  }

  export const Errors = {
    NotFound: UnitErrors.UnitNotFound,
    /** The unit is not the user's. */
    NotYourUnit: UnitErrors.NotYourUnit,
    Invalid: UnitErrors.Invalid,
  } as const;
}
