/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /racas` no servidor: as raças (da espécie, se pedida) com a contagem de pets.
 */
import { BreedQuery } from 'petshop-api';
import { BreedCriteria, PetCriteria } from '../../data/criteria';
import { type ResourceDeps } from '../../rest/resource';
import { queryOf } from '../customers/customer_mapping';
import { all } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class BreedQueryResource extends BreedQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<BreedQuery.Outcome> {
    const { data } = this.deps;
    const speciesId = queryOf(this.queryParams).query.get('especie') || undefined;
    const criteria = new BreedCriteria();
    if (speciesId) criteria.speciesId().eq(speciesId);
    return this.outcome({ breeds: await all(await data.breeds.list(criteria), async (b) => ({ ...b, petCount: await data.pets.count(new PetCriteria().breedId().eq(b.id)) })) });
  }
}
