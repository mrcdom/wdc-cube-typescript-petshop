/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units` — the chain's units.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Unit } from './unit_types';

/** The chain's units. */
export class UnitQuery extends RestAction<UnitQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/units' };

  protected override decode(reply: RestReply): UnitQuery.Outcome {
    return this.decoded(reply, { units: reply.body as Unit[] });
  }

  override encode(outcome: UnitQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.units };
  }
}

export namespace UnitQuery {
  export interface Outcome extends RestOutcome {
    units: Unit[];
  }
}
