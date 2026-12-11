/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /breeds` — the breeds (of one species, or all), with the pet count.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { BreedRow } from './pet_types';

/** The breeds. */
export class BreedQuery extends RestAction<BreedQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/breeds' };

  /** Only those of the species. */
  species(species: string | undefined): this {
    this.queryParams['species'] = species;
    return this;
  }

  protected override decode(reply: RestReply): BreedQuery.Outcome {
    return this.decoded(reply, { breeds: reply.body as BreedRow[] });
  }

  override encode(outcome: BreedQuery.Outcome): RestResponse {
    return { status: outcome.status, body: outcome.breeds };
  }
}

export namespace BreedQuery {
  export interface Outcome extends RestOutcome {
    /** The breeds. */
    breeds: BreedRow[];
  }
}
