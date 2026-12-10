/*
 * Copyright (c) WeDoCode. Licença MIT (ver LICENSE).
 *
 * `GET /tutores` no servidor: busca, situação e unidade; ordenação e página (padrão: nome).
 */
import { CustomerQuery } from 'petshop-api';
import type { Customer, CustomerRow } from 'petshop-api';
import { CustomerCriteria } from '../../data/criteria';
import { textFilter, type Sortable } from '../../query';
import { queryChoice, queryId, queryPage, queryText } from '../../rest/params';
import { type ResourceDeps } from '../../rest/resource';
import { CUSTOMER_SITUATIONS } from '../../seed/campaigns';
import { customerRows } from '../shared-data';
import { today } from './customer_mapping';

const CUSTOMER_SORT: Sortable<CustomerRow> = {
  id: (r) => r.id,
  name: (r) => r.name,
  cpf: (r) => r.cpf,
  createdAt: (r) => r.createdAt,
  balance: (r) => r.balance,
  petCount: (r) => r.petCount,
  unitName: (r) => r.unitName,
  situation: (r) => r.situation,
};
import type { ServerSession } from '../../rest/server-session';

export class CustomerQueryResource extends CustomerQuery {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerQuery.Outcome> {
    const { data } = this.deps;
    const query = this.queryParams;
    const situation = queryChoice(query, 'situacao', CUSTOMER_SITUATIONS);
    const unitId = queryId(query, 'unidade');
    const search = textFilter<Customer>(queryText(query, 'q'), (c) => `${c.name} ${c.cpf} ${c.email} ${c.phones.join(' ')}`);
    const day = today({ data });
    const criteria = new CustomerCriteria();
    if (unitId !== undefined) criteria.unitId().eq(unitId);
    const customers = (await data.customers.list(criteria)).filter((c) => !search || search(c));
    const rows = (await customerRows(data, customers, day)).filter((r) => !situation || r.situation === situation);
    return this.outcome({ page: queryPage(query, rows, CUSTOMER_SORT, [{ field: 'name', desc: false }]) });
  }
}
