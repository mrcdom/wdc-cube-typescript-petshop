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
 * The counts of each value under the other filters (`countEach`: one aggregate over the index, one count each over
 * SQL). The facets whose own filter is not set read the list's criteria itself, so they go together
 * (`PetListRepository.panelOf`: over the index, the species and the sizes in one search).
 */
import { PetFacetsGet, SIZES, type AnimalSize, type PetFacets } from 'petshop-shared-api';
import { fetchAll, PetCriteria, SpeciesCriteria, type PetPanelCount } from 'petshop-backend-domain';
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

    // the facets side by side: the total, then each value of a filter alone under the others
    const speciesCases = Object.fromEntries(species.map((s) => [s.id!, new PetCriteria().speciesId().eq(s.id!)]));
    const sizeCases = Object.fromEntries(SIZES.map((size) => [size, new PetCriteria().size().eq(size)]));
    // the facets whose own filter is not set: together, under the list's criteria; the others apart
    const speciesCount = { cases: speciesCases, group: 'speciesId' };
    const sizeCount = { cases: sizeCases, group: 'size' };
    const shared: Record<string, PetPanelCount> = {
      ...(filters.species === undefined && { species: speciesCount }),
      ...(filters.size === undefined && { size: sizeCount }),
    };
    // prettier-ignore
    const [total, panel, ownSpecies, ownSize] = await Promise.all([
      repo.petList.count(criteria(filters)),
      Object.keys(shared).length > 0 ? repo.petList.panelOf(criteria(filters), shared) : ({} as Record<string, Record<string, number>>),
      filters.species === undefined ? undefined : repo.petList.countEach(criteria({ ...filters, species: undefined }), speciesCases, 'speciesId'),
      filters.size    === undefined ? undefined : repo.petList.countEach(criteria({ ...filters, size: undefined }),    sizeCases,    'size'),
    ]);
    const perSpecies: Record<string, number> = ownSpecies ?? panel['species']!;
    const perSize: Record<string, number> = ownSize ?? panel['size']!;

    const facets: PetFacets = {
      total,
      species: species.map((s) => ({ id: s.id!, count: perSpecies[s.id!] ?? 0 })),
      sizes: SIZES.map((size) => ({ size, count: perSize[size] ?? 0 })),
    };
    return action.outcome({ facets });
  }
}
