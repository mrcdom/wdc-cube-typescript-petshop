/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /breeds` on the server: the breeds (of the species, if requested) with the pet count.
 */
import { BreedQuery } from 'petshop-shared-api';
import { BreedCriteria, PetCriteria } from 'petshop-backend-domain';
import { type ResourceDeps } from '../../rest/resource';
import { queryText } from '../../rest/params';
import { all } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class BreedQueryResource extends BreedQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<BreedQuery.Outcome> {
    const { data } = this.deps;
    const speciesId = queryText(this.queryParams, 'species');
    const criteria = new BreedCriteria();
    if (speciesId) criteria.speciesId().eq(speciesId);
    return this.outcome({
      breeds: await all(await data.breeds.list(criteria), async (b) => ({ ...b, petCount: await data.pets.count(new PetCriteria().breedId().eq(b.id)) })),
    });
  }
}
