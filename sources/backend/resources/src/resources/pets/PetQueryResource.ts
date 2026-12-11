/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /pets` on the server: species, size, customer and search; sorting and page (default: name).
 */
import { PetQuery } from 'petshop-shared-api';
import { SIZES, type PetRow } from 'petshop-shared-api';
import { PetCriteria } from 'petshop-backend-domain';
import { textFilter, type Sortable } from '../../query';
import { queryChoice, queryId, queryPage, queryText } from '../../rest/params';
import { type ResourceDeps } from '../../rest/resource';
import { petRows } from '../shared-data';

const PET_SORT: Sortable<PetRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  customerName: (r) => r.customerName,
  speciesName: (r) => r.speciesName,
  breedName: (r) => r.breedName,
  birth: (r) => r.birth,
  size: (r) => SIZES.indexOf(r.size),
};
import type { ServerSession } from '../../rest/server-session';

export class PetQueryResource extends PetQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<PetQuery.Outcome> {
    const { repo } = this.deps;
    const query = this.queryParams;
    const speciesId = queryText(query, 'species');
    const size = queryChoice(query, 'animalSize', SIZES);
    const customerId = queryId(query, 'customer');
    const criteria = new PetCriteria();
    if (speciesId) criteria.speciesId().eq(speciesId);
    if (size) criteria.size().eq(size);
    if (customerId !== undefined) criteria.customerId().eq(customerId);
    const rows = await petRows(repo, await repo.pets.list(criteria));
    const search = textFilter<PetRow>(queryText(query, 'q'), (r) => `${r.name} ${r.customerName} ${r.breedName} ${r.speciesName}`);
    return this.outcome({ page: queryPage(query, search ? rows.filter(search) : rows, PET_SORT, [{ field: 'name', desc: false }]) });
  }
}
