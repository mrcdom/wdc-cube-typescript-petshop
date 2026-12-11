/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units` — the chain's units.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { Unit } from './unit_types';

/** The chain's units. */
export class UnitQuery extends RestAction<UnitQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/units' };
  static override readonly reply: Reply<UnitQuery.Outcome> = Reply.body('units');
}

export namespace UnitQuery {
  export interface Outcome extends RestOutcome {
    units: Unit[];
  }
}
