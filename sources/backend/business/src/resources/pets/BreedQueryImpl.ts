/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /breeds` on the server: the breeds (of the species, if requested) with the pet count.
 */
import { BreedQuery } from 'petshop-shared-api';
import { BreedCriteria, BreedRepository, fetchAll, PetCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { all } from './pet_mapping';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

export class BreedQueryImpl extends ApiImpl<BreedQuery> {
  constructor() {
    super(BreedQuery);
  }

  async execute(action: BreedQuery, session: ServerSession): Promise<BreedQuery.Outcome> {
    const { repo } = session;
    const speciesId = action.species;
    // prettier-ignore
    const breeds = await fetchAll(repo.breeds, new BreedCriteria()
      .speciesId().eq(speciesId)
      .withProjection({ ...BreedRepository.newProjection(), size: PV.str }));
    return action.outcome({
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
