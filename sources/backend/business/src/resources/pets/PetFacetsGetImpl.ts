/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets/facets` on the server: the counts of the list's panel, read from the list's repository
 * (`PetshopRepo.petList`: the index or SQL) under the list's filters, each facet without its own filter (the filters
 * again with the facet's value in place of the chosen one):
 *
 * - the total, every filter applied;
 * - each species' (every species, in the order of their names in the request's language);
 * - each size's (in the order of `SIZES`).
 *
 * One count each: a few values, which every engine answers.
 */
import { PetFacetsGet, SIZES, type AnimalSize, type PetFacets } from 'petshop-shared-api';
import { fetchAll, PetCriteria, SpeciesCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { compareValues } from '../../query';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

/** The list's filters. */
interface PetListFilters {
  search?: string | undefined;
  species?: string | undefined;
  size?: AnimalSize | undefined;
  customer?: number | undefined;
}

export class PetFacetsGetImpl extends ApiImpl<PetFacetsGet> {
  constructor() {
    super(PetFacetsGet);
  }

  async execute(action: PetFacetsGet, session: ServerSession): Promise<PetFacetsGet.Outcome> {
    const { repo } = session;
    const filters: PetListFilters = { search: action.search, species: action.species, size: action.animalSize, customer: action.customer };
    // prettier-ignore
    const criteria = (f: PetListFilters) => new PetCriteria()
      .speciesId().eq(f.species)
      .size().eq(f.size)
      .customerId().eq(f.customer)
      .search().words(f.search);

    // prettier-ignore
    const species = (await fetchAll(repo.species, new SpeciesCriteria()
      .withProjection({ id: PV.str, name: PV.str })))
      .sort((a, b) => compareValues(a.name, b.name) || compareValues(a.id, b.id));

    // the facets side by side: each one a count of its own
    const count = (f: PetListFilters) => repo.petList.count(criteria(f));
    const [total, perSpecies, perSize] = await Promise.all([
      count(filters),
      Promise.all(species.map((s) => count({ ...filters, species: s.id! }))),
      Promise.all(SIZES.map((size) => count({ ...filters, size }))),
    ]);

    const facets: PetFacets = {
      total,
      species: species.map((s, i) => ({ id: s.id!, count: perSpecies[i]! })),
      sizes: SIZES.map((size, i) => ({ size, count: perSize[i]! })),
    };
    return action.outcome({ facets });
  }
}
