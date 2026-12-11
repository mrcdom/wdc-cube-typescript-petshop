/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /breeds` on the server: the breeds (of the species, if requested) with the pet count.
 */
import { BreedQuery } from 'petshop-shared-api';
import { BreedCriteria, BreedRepository, fetchAll, PetCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-framework-domain';
import { type ResourceDeps } from '../../rest/resource';
import { queryText } from '../../rest/params';
import { all } from './pet_mapping';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

export class BreedQueryResource extends BreedQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<BreedQuery.Outcome> {
    const { repo } = this.deps;
    const speciesId = queryText(this.queryParams, 'species');
    // prettier-ignore
    const breeds = await fetchAll(repo.breeds, new BreedCriteria()
      .speciesId().eq(speciesId)
      .withProjection({ ...BreedRepository.newProjection(), size: PV.str }));
    return this.outcome({
      breeds: await all(breeds, async (b) => ({
        id: b.id!,
        speciesId: b.species?.id ?? '',
        group: b.group ?? '',
        name: b.name ?? '',
        // the typical size, as the record has it (not in the API's `Breed`, but the row has always carried it)
        ...(b.size !== undefined && { size: b.size }),
        // prettier-ignore
        petCount: await repo.pets.count(new PetCriteria()
          .breedId().eq(b.id!)),
      })),
    });
  }
}
