/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /species` — the species, with the breed and pet counts.
 */
import { RestAction } from '../rest_action';
import { Reply } from '../rest_reply';
import type { RestOutcome, RestRoute } from '../rest_types';
import type { SpeciesRow } from './pet_types';

/** The species. */
export class SpeciesQuery extends RestAction<SpeciesQuery.Outcome> {
  static override readonly route: RestRoute = {
    method: 'GET',
    path: '/species',
  };
  static override readonly reply: Reply<SpeciesQuery.Outcome> = Reply.body('species');
}

export namespace SpeciesQuery {
  export interface Outcome extends RestOutcome {
    /** The species. */
    species: SpeciesRow[];
  }
}
