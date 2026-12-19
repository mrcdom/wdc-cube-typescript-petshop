/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets` on the server: species, size, customer and search; sorting and page (default: name).
 *
 * The filters by species, size and customer and the search (`PetCriteria.search`: each word in the pet's, the
 * customer's, the breed's or the species' name, accents and case aside) are criteria. The list reads
 * `PetshopRepo.petList`: the search index when the backend has one, SQL otherwise.
 *
 * - **Over the index** (`petList.orders`: every field): the index delivers the page's keys, in the order, and the
 *   total in one read (`fetchAndCount`); a page past the last becomes the last, read again only then.
 * - **Over SQL** the Portuguese collation order stays here: every filtered pet comes with only what it reads (the
 *   name, the birth, the size and the keys of the customer, the species and the breed, whose names come in one read
 *   each, instead of a subquery per pet).
 *
 * The page's rows come in one more query with the row projection (the photos, the weighings: not in the index).
 */
import { PAGE_SIZES, PET_SORT_FIELDS, PetQuery } from 'petshop-shared-api';
import { SIZES, type PetRow } from 'petshop-shared-api';
import { BreedCriteria, fetchAll, PetCriteria, petOrderBy, SpeciesCriteria } from 'petshop-backend-domain';
import { ProjectionValues } from 'wdc-persistence-domain';
import { sortBy, type SortableFields } from '../../query';
import { pageWithin } from '../../rest/params';
import { customerNames, petRowsOf } from '../shared-data';
import { ApiImpl } from '../../rest/api-impl';
import type { ServerSession } from '../../rest/server-session';

const PV = ProjectionValues.INSTANCE;

/** What the order reads of a pet. */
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

export class PetQueryImpl extends ApiImpl<PetQuery> {
  constructor() {
    super(PetQuery);
  }

  async execute(action: PetQuery, session: ServerSession): Promise<PetQuery.Outcome> {
    const { repo } = session;
    const speciesId = action.species;
    const size = action.animalSize;
    const customerId = action.customer;
    const terms = action.sort;
    const pageSize = action.size ?? PAGE_SIZES[0];
    const requested = action.page ?? 0;
    const order = terms.length ? terms : [{ field: 'name', desc: false }];
    // prettier-ignore
    const criteria = () => new PetCriteria()
      .speciesId().eq(speciesId)
      .size().eq(size)
      .customerId().eq(customerId)
      .search().words(action.search);

    const orderBy = petOrderBy(order);
    if (repo.petList.orders(orderBy)) {
      // prettier-ignore
      const sorted = criteria()
        .withOrderBy(orderBy)
        .withProjection({ id: PV.i64 });
      // the page's keys and the total in one read; a page past the last becomes the last (read again, only then)
      // prettier-ignore
      const { items: first, totalItems: total } = await repo.petList.fetchAndCount(sorted, requested * pageSize, pageSize);
      const page = pageWithin(requested, total, pageSize);
      // prettier-ignore
      const pets = page === requested ? first : await repo.petList.fetch(sorted, page * pageSize, pageSize);
      const ids = pets.map((p) => p.id!);
      return action.outcome({ page: { items: await petRowsOf(repo, ids, session.server.fileUrls), total, page, size: pageSize } });
    }

    // the fields of `SortRow` (the relations by key: their names are read apart)
    // prettier-ignore
    const pets = await fetchAll(repo.pets, criteria()
      .withProjection({
        id:       PV.i64,
        name:     PV.str,
        size:     'M',
        birth:    PV.str,
        customer: { id: PV.i64 },
        species:  { id: PV.str },
        breed:    { id: PV.i64 },
      }));

    // the names of the relations, only when the order reads them
    const reads = (field: keyof SortRow) => terms.some((t) => t.field === field);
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
    const sorted = sortBy(rows, order, PET_SORT);
    const page = pageWithin(requested, sorted.length, pageSize);
    const ids = sorted.slice(page * pageSize, page * pageSize + pageSize).map((r) => r.id);
    return action.outcome({ page: { items: await petRowsOf(repo, ids, session.server.fileUrls), total: sorted.length, page, size: pageSize } });
  }
}
