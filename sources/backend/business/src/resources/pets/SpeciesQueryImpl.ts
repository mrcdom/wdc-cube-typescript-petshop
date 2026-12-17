/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /species` on the server: the species with the breed and pet counts.
 */
import { SpeciesQuery } from 'petshop-shared-api';
import { BreedCriteria, fetchAll, PetCriteria, SpeciesCriteria } from 'petshop-backend-domain';
import { all } from './pet_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

export class SpeciesQueryImpl extends ApiImpl<SpeciesQuery> {
  constructor() {
    super(SpeciesQuery);
  }

  async execute(action: SpeciesQuery, session: ServerSession): Promise<SpeciesQuery.Outcome> {
    const { repo } = session;
    // prettier-ignore
    const species = await fetchAll(repo.species, new SpeciesCriteria());
    return action.outcome({
      species: await all(species, async (s) => ({
        id: s.id!,
        name: s.name ?? '',
        // prettier-ignore
        breedCount: await repo.breeds.count(new BreedCriteria()
          .speciesId().eq(s.id!)),
        // prettier-ignore
        petCount: await repo.pets.count(new PetCriteria()
          .speciesId().eq(s.id!)),
      })),
    });
  }
}
