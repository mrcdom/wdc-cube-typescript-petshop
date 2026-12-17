/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/facets` — the facets of the pet list under the same filters as `PetQuery` (no order, no page): the total,
 * each species' pets and each size's, every facet counted without its own filter.
 *
 *   const { facets } = await new PetFacetsGet({ search: 'rex', animalSize: 'M' }).run(session);
 */
import { RestAction } from '../rest_action';
import { query } from '../rest_fields';
import { Reply } from '../rest_reply';
import { choice, id, text } from '../codecs/index';
import type { RestOutcome, RestRoute } from '../rest_types';
import { RestErrors } from '../rest_error';
import { SIZES, type AnimalSize, type PetFacets } from './pet_types';

/** The facets of the pet list. */
export class PetFacetsGet extends RestAction<PetFacetsGet.Outcome, PetFacetsGet> {
  static override readonly route: RestRoute = { method: 'GET', path: '/pets/facets' };
  static override readonly reply: Reply<PetFacetsGet.Outcome> = Reply.body('facets');

  /** Search: all the words in the name, customer, breed or species. */
  @query('q', text)                   search?: string;
  /** Only those of the species. */
  @query('species', text)             species?: string;
  /** Only those of the animal size. */
  @query('animalSize', choice(SIZES)) animalSize?: AnimalSize;
  /** Only the customer's. */
  @query('customer', id)              customer?: number;
}

export namespace PetFacetsGet {
  export interface Outcome extends RestOutcome {
    facets: PetFacets;
  }

  export const Errors = {
    BadRequest: RestErrors.BadRequest,
  } as const;
}
