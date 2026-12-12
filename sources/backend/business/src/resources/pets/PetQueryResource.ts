/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets` on the server: species, size, customer and search; sorting and page (default: name).
 *
 * The filters by species, size and customer are criteria. The accent-insensitive search and the Portuguese collation
 * order stay here: every filtered pet comes with only what they read (the name, the birth, the size and the keys of
 * the customer, the species and the breed, whose names come in one read each, instead of a subquery per pet), and
 * the page's rows come in one more query with the row projection.
 */
import { PAGE_SIZES, PET_SORT_FIELDS, PetQuery } from 'petshop-shared-api';
import { SIZES, type PetRow } from 'petshop-shared-api';
import { BreedCriteria, fetchAll, PetCriteria, SpeciesCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { sortBy, textFilter, type SortableFields } from '../../query';
import { pageWithin } from '../../rest/params';
import { type ResourceDeps } from '../../rest/resource';
import { customerNames, petRowsOf } from '../shared-data';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

/** What the search and the order read of a pet. */
type SortRow = Pick<PetRow, 'id' | 'name' | 'customerName' | 'speciesName' | 'breedName' | 'birth' | 'size'>;

const PET_SORT: SortableFields<SortRow, typeof PET_SORT_FIELDS> = {
  id: (r) => r.id,
  name: (r) => r.name,
  customerName: (r) => r.customerName,
  speciesName: (r) => r.speciesName,
  breedName: (r) => r.breedName,
  birth: (r) => r.birth,
  size: (r) => SIZES.indexOf(r.size),
};

export class PetQueryResource extends PetQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetQuery.Outcome> {
    const { repo } = this.deps;
    const speciesId = this.species;
    const size = this.animalSize;
    const customerId = this.customer;
    const terms = this.sort;
    const pageSize = this.size ?? PAGE_SIZES[0];
    const requested = this.page ?? 0;
    // the fields of `SortRow` (the relations by key: their names are read apart)
    // prettier-ignore
    const pets = await fetchAll(repo.pets, new PetCriteria()
      .speciesId().eq(speciesId)
      .size().eq(size)
      .customerId().eq(customerId)
      .withProjection({
        id:       PV.i64,
        name:     PV.str,
        size:     'M',
        birth:    PV.str,
        customer: { id: PV.i64 },
        species:  { id: PV.str },
        breed:    { id: PV.i64 },
      }));

    // the names of the relations, only when the search or the order reads them
    const q = this.search;
    const reads = (field: keyof SortRow) => !!q || terms.some((t) => t.field === field);
    const [customerName, species, breeds] = await Promise.all([
      reads('customerName') ? customerNames(repo, [...new Set(pets.map((p) => p.customer!.id!))]) : new Map<number, string>(),
      // prettier-ignore
      reads('speciesName') ? fetchAll(repo.species, new SpeciesCriteria()
        .withProjection({ id: PV.str, name: PV.str })) : [],
      // prettier-ignore
      reads('breedName') ? fetchAll(repo.breeds, new BreedCriteria()
        .withProjection({ id: PV.i64, name: PV.str })) : [],
    ]);
    const speciesName = new Map(species.map((s) => [s.id!, s.name ?? '']));
    const breedName = new Map(breeds.map((b) => [b.id!, b.name ?? '']));
    const rows: SortRow[] = pets.map((p) => ({
      id: p.id!,
      name: p.name ?? '',
      customerName: customerName.get(p.customer!.id!) ?? '',
      speciesName: speciesName.get(p.species!.id!) ?? '',
      breedName: p.breed ? (breedName.get(p.breed.id!) ?? '') : '',
      birth: p.birth ?? null,
      size: p.size ?? 'M',
    }));
    const search = textFilter<SortRow>(q, (r) => `${r.name} ${r.customerName} ${r.breedName} ${r.speciesName}`);
    const sorted = sortBy(search ? rows.filter(search) : rows, terms.length ? terms : [{ field: 'name', desc: false }], PET_SORT);
    const page = pageWithin(requested, sorted.length, pageSize);
    const ids = sorted.slice(page * pageSize, page * pageSize + pageSize).map((r) => r.id);
    return this.outcome({ page: { items: await petRowsOf(repo, ids, this.deps.server.fileUrls), total: sorted.length, page, size: pageSize } });
  }
}
