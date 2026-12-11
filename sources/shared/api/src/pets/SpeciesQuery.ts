/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /species` — the species, with the breed and pet counts.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { SpeciesRow } from './pet_types';

/** The species. */
export class SpeciesQuery extends RestAction<SpeciesQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/species',
  };

  protected override decode(reply: RestReply): SpeciesQuery.Outcome {
    return this.decoded(reply, { species: reply.body as SpeciesRow[] });
  }

  override encode(outcome: SpeciesQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.species };
  }
}

export namespace SpeciesQuery {
  export interface Outcome extends RestOutcome {
    /** The species. */
    species: SpeciesRow[];
  }
}
