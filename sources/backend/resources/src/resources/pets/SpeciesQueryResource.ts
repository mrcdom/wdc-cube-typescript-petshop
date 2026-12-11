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
    return this.outcome({
      species: await all(await fetchAll(repo.species, new SpeciesCriteria()), async (s) => ({
        id: s.id!,
        name: s.name ?? '',
        breedCount: await repo.breeds.count(new BreedCriteria().speciesId().eq(s.id!)),
        petCount: await repo.pets.count(new PetCriteria().speciesId().eq(s.id!)),
      })),
    });
  }
}
