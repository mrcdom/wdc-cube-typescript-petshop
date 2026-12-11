/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `PUT /units/:id` — changes the name, monthly goal, opening hours and holidays of one of the user's units. Managers only.
 * Absent fields stay as they are. Returns the saved unit.
 *
 *   const { unit } = await new UnitUpdate({ id: 1, fields: { name: 'São Paulo Centro', monthlyGoal: 20_000_000 } }).run(session);
 */
import { RestAction } from '../rest_action';
import { body, path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id, object } from '../codecs/index';
import type { RestOutcome, RestProfiles, RestRoute } from '../rest_types';
import type { Profile } from '../session/session_types';
import { UnitErrors, type Unit, type UnitChanges } from './unit_types';

/** Changes a unit. */
export class UnitUpdate extends RestAction<UnitUpdate.Outcome, UnitUpdate> {
  static override readonly route: RestRoute = { method: 'PUT', path: '/units/:id' };
  static override readonly profiles: RestProfiles = ['manager'] satisfies Profile[];
  static override readonly reply: Reply<UnitUpdate.Outcome> = Reply.body('unit');

  // prettier-ignore
  /** The unit. */
  @path('id', id) id!: number;
  // prettier-ignore
  /** The changes: name (up to 40 characters), monthly goal (cents), hours (7 days, Sunday first; `null` = closed), holidays (ISO). */
  @body(object)   fields!: UnitChanges;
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
