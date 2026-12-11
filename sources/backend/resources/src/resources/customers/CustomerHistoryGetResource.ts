/*
 * Copyright (c) WeDoCode. MIT License (see LICENSE).
 *
 * `GET /customers/:id/history` on the server: up to 100 visits (of the pets) and 100 purchases, most recent first.
 */
import { CustomerHistoryGet } from 'petshop-shared-api';
import { SaleCriteria, VisitCriteria } from 'petshop-backend-domain';
import { pathId, type ResourceDeps } from '../../rest/resource';
import { all, petIdsOf } from '../pets/pet_mapping';
import { saleRows, visitRow } from '../shared-data';
import { findCustomer } from './customer_mapping';
import type { ServerSession } from '../../rest/server-session';
import { ProjectionValues } from 'wdc-framework-domain';

export class CustomerHistoryGetResource extends CustomerHistoryGet {
  constructor(private readonly deps: ResourceDeps) {
    super();
  }

  override async run(_session: ServerSession): Promise<CustomerHistoryGet.Outcome> {
    const caller = { repo: this.deps.repo };
    const { repo } = caller;
    const customer = await findCustomer(caller, pathId(this.pathParams['id']), { id: ProjectionValues.INSTANCE.i64 });
    const customerId = customer.id!;
    const perPet = await all(await petIdsOf(caller, customerId), (petId) => repo.visits.list(new VisitCriteria().petId().eq(petId)));
    const visits = await all(
      perPet
        .flat()
        .sort((a, b) => b.start.localeCompare(a.start))
        .slice(0, 100),
      (v) => visitRow(repo, v),
    );
    const sales = await saleRows(
      repo,
      (await repo.sales.list(new SaleCriteria().customerId().eq(customerId))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 100),
    );
    return this.outcome({ history: { visits, sales } });
  }
}
