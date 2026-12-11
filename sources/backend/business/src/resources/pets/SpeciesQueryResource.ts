/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /species` on the server: the species with the breed and pet counts.
 */
import { SpeciesQuery } from 'petshop-shared-api';
import { BreedCriteria, fetchAll, PetCriteria, SpeciesCriteria } from 'petshop-backend-domain';
import { type ResourceDeps } from '../../rest/resource';
import { all } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

export class SpeciesQueryResource extends SpeciesQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<SpeciesQuery.Outcome> {
    const { repo } = this.deps;
    // prettier-ignore
    const species = await fetchAll(repo.species, new SpeciesCriteria());
    return this.outcome({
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
