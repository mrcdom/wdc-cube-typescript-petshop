/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /pets` no servidor: espécie, porte, tutor e busca; ordenação e página (padrão: nome).
 */
import { PetQuery } from 'petshop-api';
import { SIZES, type PetRow } from 'petshop-api';
import { PetCriteria } from '../../data/criteria';
import { paginate, textFilter, type Sortable } from '../../query';
import { queryChoice, queryId } from '../../route';
import { type ResourceDeps } from '../../rest/resource';
import { queryOf } from '../customers/customer_mapping';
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
    const { data } = this.deps;
    const query = queryOf(this.queryParams);
    const speciesId = query.query.get('especie') || undefined;
    const size = queryChoice(query, 'porte', SIZES);
    const customerId = queryId(query, 'tutor');
    const criteria = new PetCriteria();
    if (speciesId) criteria.speciesId().eq(speciesId);
    if (size) criteria.size().eq(size);
    if (customerId !== undefined) criteria.customerId().eq(customerId);
    const rows = await petRows(data, await data.pets.list(criteria));
    const search = textFilter<PetRow>(query.query.get('q'), (r) => `${r.name} ${r.customerName} ${r.breedName} ${r.speciesName}`);
    return this.outcome({ page: paginate(query, search ? rows.filter(search) : rows, PET_SORT, [{ field: 'name', desc: false }]) });
  }
}
