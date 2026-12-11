/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /units/:id` — a unit. Nonexistent: `UnitErrors.UnitNotFound` (404).
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { Unit } from './unit_types';

/** A unit. */
export class UnitGet extends RestAction<UnitGet.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/units/:id' };

  /** The unit. */
  id(id: number): this {
    this.pathParams['id'] = id;
    return this;
  }

  protected override decode(reply: RestReply): UnitGet.Outcome {
    return this.decoded(reply, { unit: reply.body as Unit });
  }

  override encode(outcome: UnitGet.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.unit };
  }
}

export namespace UnitGet {
  export interface Outcome extends RestOutcome {
    unit: Unit;
  }
}
