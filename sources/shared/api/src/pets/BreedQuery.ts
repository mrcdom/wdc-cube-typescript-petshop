/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /breeds` — as raças (de uma espécie, ou todas), com a contagem de pets.
 */
import { RestAction } from '../rest_action';
import type { RestOutcome, RestReply, RestResponse, RestRoute } from '../rest_types';
import type { BreedRow } from './pet_types';

/** As raças. */
export class BreedQuery extends RestAction<BreedQuery.Outcome> {
  static override readonly route: RestRoute = { method: 'GET', path: '/breeds' };

  /** Só as da espécie. */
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
    /** As raças. */
    breeds: BreedRow[];
  }
}
