/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/history` on the server: até 100 atendimentos (dos pets) e 100 compras, mais recentes primeiro.
 */
import { CustomerHistoryGet } from 'petshop-shared-api';
import { SaleCriteria, VisitCriteria } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { all, petsOf } from '../pets/pet_mapping';
import { saleRows, visitRow } from '../shared-data';
import { findCustomer } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';

export class CustomerHistoryGetResource extends CustomerHistoryGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerHistoryGet.Outcome> {
    const caller = { data: this.deps.data };
    const { data } = caller;
    const customer = await findCustomer(caller, pathId(this.pathParams['id']));
    const perPet = await all(await petsOf(caller, customer.id), (p) => data.visits.list(new VisitCriteria().petId().eq(p.id)));
    const visits = await all(
      perPet
        .flat()
        .sort((a, b) => b.start.localeCompare(a.start))
        .slice(0, 100),
      (v) => visitRow(data, v),
    );
    const sales = await saleRows(
      data,
      (await data.sales.list(new SaleCriteria().customerId().eq(customer.id))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100),
    );
    return this.outcome({ history: { visits, sales } });
  }
}
