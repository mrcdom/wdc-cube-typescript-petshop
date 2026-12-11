/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units/:id` — a unit. Nonexistent: `UnitErrors.UnitNotFound` (404).
 */
import { RestAction } from '../rest_action';
import { path } from '../rest_fields';
import { Reply } from '../rest_reply';
import { id } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { Unit } from './unit_types';

/** A unit. */
export class UnitGet extends RestAction<UnitGet.Outcome, UnitGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/units/:id' };
  static override readonly reply: Reply<UnitGet.Outcome> = Reply.body('unit');

  // prettier-ignore
  /** The unit. */
  @path('id', id) id!: number;
}

export namespace UnitGet {
  export interface Outcome extends RestOutcome {
    unit: Unit;
  }
}
